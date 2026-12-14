// The "typing wins" live refresh controller: deferral, blur flush, reconnect.
import { describe, expect, test } from "bun:test";
import { createFakeClock } from "../../../helpers/fake-clock";
import type { FakeClock } from "../../../helpers/fake-clock";
import { RECONNECT_BASE_MS } from "../../../../src/web/ui-state/RECONNECT_BASE_MS";
import { RECONNECT_MAX_MS } from "../../../../src/web/ui-state/RECONNECT_MAX_MS";
import { createLiveRefreshController } from "../../../../src/web/ui-state/createLiveRefreshController";
import type { LiveRefreshOptions, TypingTarget } from "../../../../src/web/ui-state/types";

const input: TypingTarget = { tagName: "INPUT" };
const textarea: TypingTarget = { tagName: "TEXTAREA" };
const body: TypingTarget = { tagName: "BODY" };

function trackRefreshes(): { calls: { count: number }; refresh: () => void } {
  const calls = { count: 0 };
  return { calls, refresh: () => { calls.count += 1; } };
}

/** The controller's timer seam is exactly what the fake clock provides. */
function controllerOptions(clock: FakeClock): Pick<LiveRefreshOptions, "setTimer" | "clearTimer"> {
  return { setTimer: clock.setTimeout, clearTimer: clock.clearTimeout };
}

describe("createLiveRefreshController", () => {
  test("a refresh requested while typing is deferred, then performed after focus leaves", () => {
    const clock = createFakeClock();
    const { calls, refresh } = trackRefreshes();
    let focused: TypingTarget | null = input;
    const controller = createLiveRefreshController({
      refresh,
      activeElement: () => focused,
      ...controllerOptions(clock),
    });

    expect(controller.viewEvent()).toBe(true); // deferred
    clock.advance(10_000);
    expect(calls.count).toBe(0); // never fired while the cursor was in the field
    expect(controller.pendingRefresh()).toBe(true);

    focused = body; // focus left the input
    expect(controller.handleBlur()).toBe(true);
    expect(calls.count).toBe(1);
    expect(controller.pendingRefresh()).toBe(false);

    clock.advance(10_000);
    expect(calls.count).toBe(1); // exactly one refresh, no trailing duplicate
  });

  test("several events while typing still produce exactly one deferred refresh", () => {
    const clock = createFakeClock();
    const { calls, refresh } = trackRefreshes();
    let focused: TypingTarget | null = textarea;
    const controller = createLiveRefreshController({
      refresh,
      activeElement: () => focused,
      ...controllerOptions(clock),
    });

    controller.viewEvent();
    controller.viewEvent();
    controller.viewEvent();
    focused = body;
    controller.handleBlur();
    expect(calls.count).toBe(1);
    expect(controller.handleBlur()).toBe(false); // already flushed
    expect(calls.count).toBe(1);
  });

  test("blur while still inside a field keeps the refresh deferred", () => {
    const clock = createFakeClock();
    const { calls, refresh } = trackRefreshes();
    const controller = createLiveRefreshController({
      refresh,
      activeElement: () => input, // e.g. moving between two text fields
      ...controllerOptions(clock),
    });
    controller.viewEvent();
    expect(controller.handleBlur()).toBe(false);
    expect(calls.count).toBe(0);
    expect(controller.pendingRefresh()).toBe(true);
  });

  test("a deferred refresh is never dropped, even without a blur", () => {
    const clock = createFakeClock();
    const { calls, refresh } = trackRefreshes();
    const controller = createLiveRefreshController({
      refresh,
      activeElement: () => textarea,
      ...controllerOptions(clock),
    });
    controller.viewEvent();
    expect(controller.pendingRefresh()).toBe(true);
    expect(controller.flushPending()).toBe(true);
    expect(calls.count).toBe(1);
  });

  test("when not typing, events debounce into a single refresh", () => {
    const clock = createFakeClock();
    const { calls, refresh } = trackRefreshes();
    const controller = createLiveRefreshController({
      refresh,
      activeElement: () => body,
      ...controllerOptions(clock),
    });
    expect(controller.viewEvent()).toBe(false);
    expect(controller.viewEvent()).toBe(false);
    expect(calls.count).toBe(0);
    clock.advance(249);
    expect(calls.count).toBe(0);
    clock.advance(1);
    expect(calls.count).toBe(1); // one refresh for the burst
  });

  test("viewEvent() is reported to the host before deferral decisions", () => {
    const clock = createFakeClock();
    const { refresh } = trackRefreshes();
    const seen: string[] = [];
    const controller = createLiveRefreshController({
      refresh,
      viewEvent: () => seen.push("event"),
      activeElement: () => input,
      ...controllerOptions(clock),
    });
    controller.viewEvent();
    expect(seen).toEqual(["event"]);
  });

  test("blur with nothing pending performs no refresh", () => {
    const clock = createFakeClock();
    const { calls, refresh } = trackRefreshes();
    const controller = createLiveRefreshController({
      refresh,
      activeElement: () => body,
      ...controllerOptions(clock),
    });
    expect(controller.handleBlur()).toBe(false);
    expect(calls.count).toBe(0);
  });

  test("disconnects reconnect on the capped backoff schedule", () => {
    const clock = createFakeClock();
    const connects: number[] = [];
    const controller = createLiveRefreshController({
      refresh: () => {},
      connect: () => connects.push(1),
      ...controllerOptions(clock),
    });

    expect(controller.disconnected()).toBe(1000);
    clock.advance(999);
    expect(connects.length).toBe(0);
    clock.advance(1);
    expect(connects.length).toBe(1);

    expect(controller.disconnected()).toBe(2000);
    expect(controller.disconnected()).toBe(4000); // rescheduled to a later attempt
    clock.advance(4000);
    expect(connects.length).toBe(2);

    // A long outage saturates at the cap instead of growing without bound.
    for (let i = 0; i < 10; i += 1) controller.disconnected();
    const delay = controller.disconnected();
    expect(delay).toBe(RECONNECT_MAX_MS);
    clock.advance(RECONNECT_MAX_MS);
    expect(connects.length).toBe(3);
  });

  test("a reconnect resets backoff, and stop() cancels pending work", () => {
    const clock = createFakeClock();
    const connects: number[] = [];
    const states: boolean[] = [];
    const controller = createLiveRefreshController({
      refresh: () => {},
      connect: () => connects.push(1),
      onStateChange: (connected: boolean) => states.push(connected),
      ...controllerOptions(clock),
    });

    // Transitions only: the first disconnect is already "not connected".
    controller.disconnected();
    controller.disconnected();
    controller.disconnected();
    expect(controller.attempts()).toBe(3);

    controller.connected();
    expect(controller.attempts()).toBe(0);
    expect(controller.isConnected()).toBe(true);
    controller.connected(); // duplicate signal → no second transition
    expect(states).toEqual([true]);
    expect(controller.disconnected()).toBe(RECONNECT_BASE_MS); // back to base

    controller.stop();
    clock.advance(10 * RECONNECT_MAX_MS);
    expect(connects.length).toBe(0); // stop() must outlive every timer
    expect(clock.pending()).toBe(0);
    expect(states).toEqual([true, false]);
    expect(controller.disconnected()).toBeNull(); // signed out: no reschedule
    clock.advance(RECONNECT_MAX_MS);
    expect(connects.length).toBe(0);
  });
});
