import { defaultClearTimer } from "./defaultClearTimer";
import { defaultSetTimer } from "./defaultSetTimer";
import type { Debounced, DebounceOptions, TimerHandle } from "./types";

/**
 * Debounce `fn`, with two guarantees a bare setTimeout wrapper does not give:
 *
 *   * `cancel()` drops the pending call, so a view that unmounted (or a route
 *     that changed) can never rewrite the URL or re-render *another* view from
 *     a keystroke the user typed in a view that no longer exists;
 *   * `isPending()` lets the host tell "nothing scheduled" from "scheduled".
 *
 * Timers are injected for the same reason as everywhere else in this module.
 */
export function createDebounced<A extends unknown[]>({
  fn,
  delayMs = 250,
  setTimer = defaultSetTimer,
  clearTimer = defaultClearTimer,
}: DebounceOptions<A>): Debounced<A> {
  // Callers outside the type system (tests, plain-JS hosts) can still pass junk.
  if (!(fn instanceof Function)) throw new TypeError("createDebounced requires a function");
  let timer: TimerHandle | null = null;

  return {
    schedule(...args) {
      if (timer !== null) clearTimer(timer);
      timer = setTimer(() => {
        timer = null;
        fn(...args);
      }, delayMs);
    },
    cancel() {
      if (timer === null) return false;
      clearTimer(timer);
      timer = null;
      return true;
    },
    flush(...args) {
      if (timer === null) return false;
      clearTimer(timer);
      timer = null;
      fn(...args);
      return true;
    },
    isPending() {
      return timer !== null;
    },
  };
}
