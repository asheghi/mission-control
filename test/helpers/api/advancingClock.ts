import type { Clock } from "../../../src/domain/types";

/** A clock that starts at `startIso` and advances one second per read. */
export function advancingClock(startIso = "2026-01-01T00:00:00.000Z"): Clock {
  let ticks = 0;
  const base = Date.parse(startIso);
  return { now: () => new Date(base + (ticks += 1) * 1000).toISOString() };
}
