import type { ListFilters } from "../types";

/** How many facets (not counting search) narrow the list. */
export function activeFacetCount(filters: ListFilters): number {
  return (["status", "type", "assignee", "label", "due"] as const).filter((key) => filters[key] !== "").length;
}
