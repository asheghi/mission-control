import type { ListFilters } from "../types";
import { LIST_FILTER_KEYS } from "./LIST_FILTER_KEYS";
import { LIST_HASH_PREFIX } from "./LIST_HASH_PREFIX";

/** `#/list?status=doing&due=overdue` for the non-empty filters, in a stable key order. */
export function encodeListFiltersHash(filters: ListFilters): string {
  const params = new URLSearchParams();
  for (const key of LIST_FILTER_KEYS) {
    const value = key === "q" ? filters[key] : filters[key].trim();
    if (value !== "") params.set(key, value);
  }
  const query = params.toString();
  return query === "" ? LIST_HASH_PREFIX : `${LIST_HASH_PREFIX}?${query}`;
}
