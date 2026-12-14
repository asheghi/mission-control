// Guardable debounce.
import { describe, expect, test } from "bun:test";
import { createFakeClock } from "../../../helpers/fake-clock";
import { createDebounced } from "../../../../src/web/ui-state/createDebounced";

describe("createDebounced", () => {
  test("a burst of calls produces exactly one trailing invocation", () => {
    const clock = createFakeClock();
    const calls: unknown[][] = [];
    const debounced = createDebounced({
      fn: (...args: unknown[]) => calls.push(args),
      delayMs: 250,
      setTimer: clock.setTimeout,
      clearTimer: clock.clearTimeout,
    });

    debounced.schedule("a");
    clock.advance(100);
    debounced.schedule("b");
    clock.advance(100);
    debounced.schedule("c");
    expect(calls).toEqual([]);
    clock.advance(250);
    expect(calls).toEqual([["c"]]); // latest arguments win
  });

  // Regression: a keystroke typed just before a route change fired afterwards
  // and rewrote the *new* route's hash.
  test("cancel() drops the pending call so it can never fire later", () => {
    const clock = createFakeClock();
    const calls: unknown[][] = [];
    const debounced = createDebounced({
      fn: (...args: unknown[]) => calls.push(args),
      delayMs: 250,
      setTimer: clock.setTimeout,
      clearTimer: clock.clearTimeout,
    });

    debounced.schedule("stale");
    expect(debounced.isPending()).toBe(true);
    expect(debounced.cancel()).toBe(true);
    expect(debounced.isPending()).toBe(false);
    expect(debounced.cancel()).toBe(false); // idempotent
    clock.advance(10_000);
    expect(calls).toEqual([]); // unmounted view cannot rewrite another route
    expect(clock.pending()).toBe(0);
  });

  test("cancel() leaves the debounce usable afterwards", () => {
    const clock = createFakeClock();
    const calls: unknown[][] = [];
    const debounced = createDebounced({
      fn: (...args: unknown[]) => calls.push(args),
      delayMs: 100,
      setTimer: clock.setTimeout,
      clearTimer: clock.clearTimeout,
    });

    debounced.schedule("first");
    debounced.cancel();
    debounced.schedule("second");
    clock.advance(100);
    expect(calls).toEqual([["second"]]);
  });

  test("flush() runs a pending call immediately, once", () => {
    const clock = createFakeClock();
    const calls: unknown[][] = [];
    const debounced = createDebounced({
      fn: (...args: unknown[]) => calls.push(args),
      delayMs: 100,
      setTimer: clock.setTimeout,
      clearTimer: clock.clearTimeout,
    });

    debounced.schedule("now");
    expect(debounced.flush("now")).toBe(true);
    expect(calls).toEqual([["now"]]);
    expect(debounced.flush("again")).toBe(false); // nothing left to flush
    clock.advance(1000);
    expect(calls).toEqual([["now"]]);
  });

  test("requires a function", () => {
    expect(() => createDebounced({ fn: undefined as unknown as () => void })).toThrow();
  });
});
