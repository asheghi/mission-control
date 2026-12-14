import type { DurationClock } from "../logger";

/** Monotonic time source used only for elapsed request duration. */
export const monotonicDurationClock: DurationClock = {
  nowMs: () => performance.now(),
};
