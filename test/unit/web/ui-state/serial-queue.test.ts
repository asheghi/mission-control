// Serialized whole-set mutations.
import { describe, expect, test } from "bun:test";
import { createSerialQueue } from "../../../../src/web/ui-state/createSerialQueue";

describe("createSerialQueue", () => {
  /**
   * Records every operation and gates each one, so the test controls exactly
   * when a run finishes. `release()` completes the oldest in-flight operation.
   */
  function gated() {
    const started: unknown[][] = [];
    const completed: unknown[][] = [];
    const gates: (() => void)[] = [];
    const invoke = (...args: unknown[]) => {
      started.push(args);
      return new Promise<void>((resolve) => {
        gates.push(() => {
          completed.push(args);
          resolve();
        });
      });
    };
    return { invoke, started, completed, release: () => gates.shift()?.() };
  }

  /** Let the queue's internal awaits settle between gate releases. */
  const settle = () => new Promise<void>((resolve) => setImmediate(resolve));

  // Regression: two overlapping whole-set PATCHes raced, and the slower one
  // landed last and resurrected labels the user had just removed.
  test("edits made while a PATCH is in flight collapse into one trailing run", async () => {
    const op = gated();
    const queue = createSerialQueue(op.invoke);

    const first = queue.schedule("ab");
    await settle(); // the first run is now genuinely in flight
    expect(op.started).toEqual([["ab"]]);
    expect(queue.isBusy()).toBe(true);

    // Three more requests while that run is in flight: only the last survives.
    void queue.schedule("a");
    void queue.schedule("b");
    const last = queue.schedule("c");
    expect(op.started).toHaveLength(1); // nothing else started concurrently

    op.release(); // finish the first run
    await settle();
    // The follow-up run carries the LATEST set, not any intermediate one.
    expect(op.completed).toEqual([["ab"]]);
    expect(op.started[1]).toEqual(["c"]);

    op.release();
    await Promise.all([first, last]);
    expect(op.completed).toEqual([["ab"], ["c"]]);
    expect(queue.isBusy()).toBe(false);
  });

  test("never runs two operations concurrently", async () => {
    let concurrent = 0;
    let peak = 0;
    const started: number[] = [];
    const completed: number[] = [];
    const gates: (() => void)[] = [];
    const queue = createSerialQueue(async (value: unknown) => {
      concurrent += 1;
      peak = Math.max(peak, concurrent);
      started.push(value as number);
      await new Promise<void>((resolve) => gates.push(resolve));
      completed.push(value as number);
      concurrent -= 1;
    });

    const a = queue.schedule(1);
    await settle(); // first run in flight
    void queue.schedule(2); // superseded by 3 before it can ever start
    const c = queue.schedule(3);
    expect(started).toEqual([1]);

    gates.shift()?.();
    await settle();
    expect(started).toEqual([1, 3]); // 2 was dropped, never sent

    gates.shift()?.();
    await Promise.all([a, c]);

    expect(completed).toEqual([1, 3]);
    expect(peak).toBe(1); // the whole point: no overlap
    expect(queue.isBusy()).toBe(false);
  });

  test("a sequential call runs immediately", async () => {
    const calls: unknown[][] = [];
    const queue = createSerialQueue((...args: unknown[]) => {
      calls.push(args);
    });

    await queue.schedule("one");
    expect(calls).toEqual([["one"]]);
    expect(queue.isBusy()).toBe(false);
    await queue.schedule("two");
    expect(calls).toEqual([["one"], ["two"]]);
  });

  test("a failing operation is contained and still drains the queued successor", async () => {
    const calls: unknown[][] = [];
    const failures: unknown[] = [];
    const queue = createSerialQueue<unknown[]>(
      (...args: unknown[]) => {
        calls.push(args);
        if (args[0] === "boom") throw new Error("failed");
      },
      { onError: (error: unknown) => failures.push(error) },
    );

    // One rejected request must not strand the user's later edits, nor leak an
    // unhandled rejection into the console.
    await queue.schedule("boom");
    expect(failures).toHaveLength(1);
    expect((failures[0] as Error).message).toBe("failed");
    expect(queue.isBusy()).toBe(false);

    await queue.schedule("after");
    expect(calls).toEqual([["boom"], ["after"]]);
    expect(failures).toHaveLength(1); // the successful call reported nothing
  });

  test("a failure with a queued successor still runs the successor", async () => {
    const calls: unknown[][] = [];
    const gates: (() => void)[] = [];
    const queue = createSerialQueue<unknown[]>(
      (...args: unknown[]) => {
        calls.push(args);
        return new Promise<void>((_resolve, reject) => {
          gates.push(() => reject(new Error("network down")));
        });
      },
      { onError: () => {} },
    );

    const first = queue.schedule("first");
    await settle(); // first request is in flight
    const second = queue.schedule("second");
    gates.shift()?.(); // fail the in-flight request
    await settle();
    expect(calls).toEqual([["first"], ["second"]]); // successor still sent
    gates.shift()?.();
    await Promise.all([first, second]);
    expect(queue.isBusy()).toBe(false);
  });

  test("requires a function", () => {
    expect(() => createSerialQueue(undefined as unknown as () => void)).toThrow();
  });
});
