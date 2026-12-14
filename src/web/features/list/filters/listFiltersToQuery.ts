import type { ListFilters } from "../types";

/**
 * The `GET /api/items` query for a filter set. `today` is the user's local
 * calendar date: "overdue" means due strictly before it (the server also
 * limits `dueBefore` to unfinished work).
 */
export function listFiltersToQuery(filters: ListFilters, today: string): Record<string, string> {
  const query: Record<string, string> = {};
  if (filters.status !== "") query.status = filters.status;
  if (filters.type !== "") query.type = filters.type;
  if (filters.assignee !== "") query.assignee = filters.assignee;
  if (filters.label !== "") query.label = filters.label;
  const q = filters.q.trim();
  if (q !== "") query.q = q;
  if (filters.due === "overdue") query.dueBefore = today;
  return query;
}
