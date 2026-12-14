import { WORK_ITEM_TYPES } from "../../../../domain/types/WORK_ITEM_TYPES";
import { LIST_STATUSES } from "../listStatuses";
import type { ListFilters } from "../types";
import { DUE_FILTERS } from "./DUE_FILTERS";

/**
 * Drop values the API would reject (an unknown status, type, or due filter)
 * so a stale bookmark falls back to "all" for that one facet instead of
 * failing the whole request. Assignee and label are validated against the
 * directory later, once it has loaded.
 */
export function sanitizeListFilters(filters: ListFilters): ListFilters {
  return {
    ...filters,
    status: filters.status === "" || LIST_STATUSES.some((status) => status === filters.status) ? filters.status : "",
    type: filters.type === "" || (WORK_ITEM_TYPES as readonly string[]).includes(filters.type) ? filters.type : "",
    due: filters.due === "" || (DUE_FILTERS as readonly string[]).includes(filters.due) ? filters.due : "",
  };
}
