import { isRecord } from "../../../lib/isRecord";
import type { Insights } from "./types";
/**
 * Accept an `/api/insights` envelope (or its `data`) when it has the shape the
 * dashboard reads; null otherwise, so a malformed reply becomes an error state
 * instead of a crash mid-render.
 */
export function insightsFromResponse(response: unknown): Insights | null {
  const data = isRecord(response) && "data" in response ? response.data : response;
  if (!isRecord(data) || typeof data.today !== "string" || !isRecord(data.totals)) return null;
  const totals = data.totals;
  const numericTotals = ["total", "open", "todo", "doing", "blocked", "done", "openPoints", "donePoints", "unassignedOpen", "overdue", "dueThisWeek"];
  if (!numericTotals.every((key) => typeof totals[key] === "number" && Number.isFinite(totals[key]))) return null;
  const lists = ["byType", "byPriority", "byAssignee", "byLabel", "throughput", "overdueItems", "dueSoonItems", "activity"];
  if (!lists.every((key) => Array.isArray(data[key]))) return null;
  return data as unknown as Insights;
}
