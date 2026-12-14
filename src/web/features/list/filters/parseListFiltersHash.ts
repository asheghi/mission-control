import type { ListFilters } from "../types";
import { cleanListFilters } from "./cleanListFilters";
import { emptyListFilters } from "./emptyListFilters";
import { LIST_FILTER_KEYS } from "./LIST_FILTER_KEYS";

/** The filter set named by a `#…?key=value` hash; unknown keys are ignored. */
export function parseListFiltersHash(hash: string): ListFilters {
  const separator = hash.indexOf("?");
  if (separator === -1) return emptyListFilters();
  const params = new URLSearchParams(hash.slice(separator + 1));
  const record: Record<string, string> = {};
  for (const key of LIST_FILTER_KEYS) {
    const value = params.get(key);
    if (value !== null) record[key] = value;
  }
  return cleanListFilters(record);
}
