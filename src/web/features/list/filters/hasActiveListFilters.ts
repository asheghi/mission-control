import type { ListFilters } from "../types";
import { LIST_FILTER_KEYS } from "./LIST_FILTER_KEYS";

/** True when anything narrows the list. The sort order only reorders it, so it does not count. */
export function hasActiveListFilters(filters: ListFilters): boolean {
  return LIST_FILTER_KEYS.some((key) => key !== "sort" && filters[key].trim() !== "");
}
