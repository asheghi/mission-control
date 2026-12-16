import { parseItemSort } from "../../../../domain/sort/parseItemSort";
import { WORK_ITEM_TYPES } from "../../../../domain/types/WORK_ITEM_TYPES";
import { LIST_STATUSES } from "../listStatuses";
import type { ListFilters } from "../types";
import { parseDateFacet } from "./dates/parseDateFacet";
import { splitList } from "./splitList";

function keepKnown(value: string, known: readonly string[]): string {
  return [...new Set(splitList(value).filter((part) => known.includes(part)))].join(",");
}

/**
 * Drop values the API would reject (an unknown status, type, priority, date
 * facet, or sort) so a stale bookmark falls back to "all" for that one facet
 * instead of failing the whole request. Assignee and label are validated
 * against the directory later, once it has loaded.
 */
export function sanitizeListFilters(filters: ListFilters): ListFilters {
  return {
    ...filters,
    status: keepKnown(filters.status, LIST_STATUSES),
    type: keepKnown(filters.type, WORK_ITEM_TYPES),
    priority: keepKnown(filters.priority, ["0", "1", "2", "3"]),
    due: parseDateFacet("due", filters.due) !== null ? filters.due : "",
    created: parseDateFacet("created", filters.created) !== null ? filters.created : "",
    updated: parseDateFacet("updated", filters.updated) !== null ? filters.updated : "",
    sort: parseItemSort(filters.sort) !== null ? filters.sort : "",
  };
}
