import type { ListFilters } from "../types";

export function filterQueryKey(filters: ListFilters): string {
  return JSON.stringify([filters.status, filters.type, filters.assignee, filters.label, filters.q, filters.due]);
}
