import type { ListFilters } from "../types";
import { dateFacetQuery } from "./dates/dateFacetQuery";

/**
 * The `GET /api/items` query for a filter set. `today` is the user's local
 * calendar date: relative presets ("overdue", "last 7 days") are resolved
 * against it on every request, so a bookmarked view never goes stale.
 */
export function listFiltersToQuery(filters: ListFilters, today: string): Record<string, string> {
  const query: Record<string, string> = {};
  for (const key of ["status", "type", "priority", "assignee", "label", "sort"] as const) {
    if (filters[key] !== "") query[key] = filters[key];
  }
  const q = filters.q.trim();
  if (q !== "") query.q = q;
  return {
    ...query,
    ...dateFacetQuery("due", filters.due, today),
    ...dateFacetQuery("created", filters.created, today),
    ...dateFacetQuery("updated", filters.updated, today),
  };
}
