import { emptyFilters } from "./emptyFilters";
import { FILTER_KEYS } from "./FILTER_KEYS";
import { MAX_QUERY_LENGTH } from "./MAX_QUERY_LENGTH";
import type { ListFilters } from "./types";

/** Any `#…?key=value` hash (list filters, not the item route) → filter set. */
export function parseListFilters(hash: unknown): ListFilters {
  const filters = emptyFilters();
  if (typeof hash !== "string") return filters;
  const separator = hash.indexOf("?");
  if (separator === -1) return filters;
  const params = new URLSearchParams(hash.slice(separator + 1));
  for (const key of FILTER_KEYS) {
    const value = params.get(key);
    if (value !== null) filters[key] = value.slice(0, MAX_QUERY_LENGTH);
  }
  return filters;
}
