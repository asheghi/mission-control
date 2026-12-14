import type { ListFilters } from "../types";

export const LIST_FILTER_KEYS = ["status", "type", "assignee", "label", "q", "due"] as const satisfies readonly (keyof ListFilters)[];
