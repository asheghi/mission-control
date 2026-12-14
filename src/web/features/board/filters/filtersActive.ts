import type { BoardFilters } from "./types";

export function filtersActive(filters: BoardFilters): boolean {
  return filters.query.trim() !== "" || filters.assignee !== "any" || filters.type !== "any" || filters.label !== "any";
}
