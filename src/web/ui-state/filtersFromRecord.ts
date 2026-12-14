import { isRecord } from "../api/isRecord";
import { emptyFilters } from "./emptyFilters";
import { FILTER_KEYS } from "./FILTER_KEYS";
import { MAX_QUERY_LENGTH } from "./MAX_QUERY_LENGTH";
import type { ListFilters } from "./types";

/** Keep only the known filter keys, as length-capped strings. */
export function filtersFromRecord(record: unknown): ListFilters {
  const filters = emptyFilters();
  if (!isRecord(record)) return filters;
  for (const key of FILTER_KEYS) {
    const value = record[key];
    if (typeof value === "string") filters[key] = value.slice(0, MAX_QUERY_LENGTH);
  }
  return filters;
}
