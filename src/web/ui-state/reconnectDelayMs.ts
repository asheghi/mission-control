import { RECONNECT_BASE_MS } from "./RECONNECT_BASE_MS";
import { RECONNECT_MAX_MS } from "./RECONNECT_MAX_MS";

/**
 * Delay before reconnect attempt `attempt` (1-based): exponential from the
 * base, clamped to the cap so an outage never produces unbounded waits or a
 * hot reconnect loop.
 */
export function reconnectDelayMs(attempt: number, baseMs = RECONNECT_BASE_MS, maxMs = RECONNECT_MAX_MS): number {
  const safeAttempt = Number.isFinite(attempt) ? Math.max(1, Math.floor(attempt)) : 1;
  const safeBase = Number.isFinite(baseMs) && baseMs > 0 ? baseMs : RECONNECT_BASE_MS;
  const safeMax = Number.isFinite(maxMs) && maxMs >= safeBase ? maxMs : Math.max(safeBase, RECONNECT_MAX_MS);
  return Math.min(safeMax, safeBase * 2 ** (safeAttempt - 1));
}
