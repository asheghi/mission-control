// Live refresh controller sessions: re-arming and stream guards.
import { describe, expect, test } from "bun:test";
import { createFakeClock } from "../../../helpers/fake-clock";
import type { FakeClock } from "../../../helpers/fake-clock";
import { RECONNECT_BASE_MS } from "../../../../src/web/ui-state/RECONNECT_BASE_MS";
import { createLiveRefreshController } from "../../../../src/web/ui-state/createLiveRefreshController";
import type { LiveRefreshOptions, TypingTarget } from "../../../../src/web/ui-state/types";

const body: TypingTarget = { tagName: "BODY" };

function trackRefreshes(): { calls: { count: number }; refresh: () => void } {
  const calls = { count: 0 };
  return { calls, refresh: () => { calls.count += 1; } };
}

/** The controller's timer seam is exactly what the fake clock provides. */
function controllerOptions(clock: FakeClock): Pick<LiveRefreshOptions, "setTimer" | "clearTimer"> {
  return { setTimer: clock.setTimeout, clearTimer: clock.clearTimeout };
}

interface GuardedHandlers {
  onEvent?: (event?: { event: string }) => void;
  onClose?: () => void;
  onError?: (error: unknown) => void;
}

describe("createLiveRefreshController sessions and stream guards", () => {
  // Regression: the page's very first render is the unauthenticated one, so the
  // controller was stopped before the user could ever sign in — and a stop()
  // that could not be undone left live updates dead for the rest of the page's
  // life, including after a later sign-out/sign-in cycle.
  test("a stopped controller can be re-armed for a later session", () => {
    const clock = createFakeClock();
    const connects: number[] = [];
    const states: boolean[] = [];
    const controller = createLiveRefreshController({
      refresh: () => {},
      connect: () => connects.push(1),
      onStateChange: (connected: boolean) => states.push(connected),
      ...controllerOptions(clock),
    });

    controller.stop();
    expect(controller.isStopped()).toBe(true);
    expect(controller.start()).toBe(true); // the sign-in path re-arms it
    expect(controller.isStopped()).toBe(false);
    expect(controller.isConnected()).toBe(false);

    // Reconnects and refreshes work again after the restart.
    expect(controller.disconnected()).toBe(RECONNECT_BASE_MS);
    clock.advance(RECONNECT_BASE_MS);
    expect(connects.length).toBe(1);

    controller.connected();
    expect(controller.isConnected()).toBe(true);
    expect(states).toEqual([true]);

    // start() on a running controller is a no-op, not a second session.
    const session = controller.sessionId();
    expect(controller.start()).toBe(false);
    expect(controller.sessionId()).toBe(session);
  });

  test("sign-in, sign-out, sign-in cycle keeps live updates working", () => {
    const clock = createFakeClock();
    const connects: number[] = [];
    const controller = createLiveRefreshController({
      refresh: () => {},
      connect: () => connects.push(1),
      ...controllerOptions(clock),
    });

    // 1. First page render with no token: stopped before any sign-in.
    controller.stop();
    // 2. Sign-in.
    controller.start();
    controller.connected();
    expect(controller.isConnected()).toBe(true);
    // 3. Sign-out, then 4. sign-in again.
    controller.stop();
    expect(controller.isConnected()).toBe(false);
    controller.start();
    controller.connected();
    expect(controller.isConnected()).toBe(true);
    // 5. An outage after the last sign-in still reconnects.
    expect(controller.disconnected()).toBe(RECONNECT_BASE_MS);
    clock.advance(RECONNECT_BASE_MS);
    expect(connects.length).toBe(1);
  });

  test("a stopped controller performs no refresh work", () => {
    const clock = createFakeClock();
    const { calls, refresh } = trackRefreshes();
    const controller = createLiveRefreshController({
      refresh,
      activeElement: () => body,
      ...controllerOptions(clock),
    });

    controller.viewEvent(); // debounce scheduled
    controller.stop();
    expect(controller.pendingRefresh()).toBe(false);
    clock.advance(10_000);
    expect(calls.count).toBe(0); // the in-flight timer must not fire
    expect(controller.viewEvent()).toBe(false);
    expect(controller.handleBlur()).toBe(false);
    expect(controller.flushPending()).toBe(false);
    clock.advance(10_000);
    expect(calls.count).toBe(0);
  });

  // Regression: a superseded stream's late callbacks could null the current
  // feed or mark a healthy stream disconnected.
  test("guard() drops callbacks from a superseded stream generation", () => {
    const controller = createLiveRefreshController({ refresh: () => {} });
    const seen: string[] = [];

    // Session 1 opens a stream and wraps its callbacks.
    const first = controller.sessionId();
    const firstHandlers: GuardedHandlers = controller.guard(first, {
      onClose: () => seen.push("close-1"),
      onEvent: () => seen.push("event-1"),
    });
    expect(controller.isCurrent(first)).toBe(true);

    // The session ends and a new one begins (sign-out → sign-in).
    controller.stop();
    controller.start();
    const second = controller.sessionId();
    expect(second).not.toBe(first);
    expect(controller.isCurrent(first)).toBe(false);

    const secondHandlers: GuardedHandlers = controller.guard(second, {
      onClose: () => seen.push("close-2"),
      onEvent: () => seen.push("event-2"),
    });

    // The OLD stream's callbacks arrive late and must do nothing at all.
    firstHandlers.onClose?.();
    firstHandlers.onEvent?.({ event: "item.updated" });
    expect(seen).toEqual([]);
    expect(controller.isConnected()).toBe(false); // never flipped by the ghost

    // The current stream's callbacks still work.
    secondHandlers.onEvent?.({ event: "item.updated" });
    expect(seen).toEqual(["event-2"]);
  });

  test("guard() ignores unknown handler names and non-functions", () => {
    const controller = createLiveRefreshController({ refresh: () => {} });
    const token = controller.sessionId();
    const guarded = controller.guard(token, {
      onClose: undefined,
      onError: "nope" as unknown as () => void,
    });
    expect(guarded.onClose).toBeUndefined();
    expect(guarded.onError).toBeUndefined();
    expect(() => controller.guard(token, {})).not.toThrow();
  });

  test("callbacks guarded against an unknown token never run", () => {
    const controller = createLiveRefreshController({ refresh: () => {} });
    const seen: string[] = [];
    const stale = controller.guard(999, { onClose: () => seen.push("close") });
    stale.onClose?.();
    expect(seen).toEqual([]);
  });
});

