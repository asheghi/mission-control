import { niceScale } from "./niceScale";
import type { Insights, ThroughputSummary } from "./types";

export function summarizeThroughput(weeks: Insights["throughput"]): ThroughputSummary {
  const created = weeks.reduce((sum, week) => sum + week.created, 0);
  const closed = weeks.reduce((sum, week) => sum + week.closed, 0);
  const peak = weeks.reduce((max, week) => Math.max(max, week.created, week.closed), 0);
  return { created, closed, net: closed - created, scale: niceScale(peak) };
}
