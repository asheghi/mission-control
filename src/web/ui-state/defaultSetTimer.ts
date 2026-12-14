import type { TimerHandle } from "./types";

// Browser default, resolved lazily inside the body (never at module scope) so
// importing this module outside a page cannot throw.
export function defaultSetTimer(fn: () => void, ms: number): TimerHandle {
  return setTimeout(fn, ms);
}
