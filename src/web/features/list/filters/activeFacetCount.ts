import type { ListFilters } from "../types";

/** How many facets (not counting search or sort) narrow the list. */
export function activeFacetCount(filters: ListFilters): number {
  return (["status", "type", "priority", "assignee", "label", "due", "created", "updated"] as const).filter((key) => filters[key] !== "").length;
}
