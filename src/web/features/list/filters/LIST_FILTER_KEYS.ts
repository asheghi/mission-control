import type { ListFilters } from "../types";

export const LIST_FILTER_KEYS = [
  "status", "type", "priority", "assignee", "label", "q", "due", "created", "updated", "sort",
] as const satisfies readonly (keyof ListFilters)[];
