import type { ListFilters } from "../types";
import { emptyListFilters } from "./emptyListFilters";
import { LIST_FILTER_KEYS } from "./LIST_FILTER_KEYS";

const MAX_VALUE_LENGTH = 256;

/** Keep only string values for known keys, trimmed to a sane length. */
export function cleanListFilters(record: unknown): ListFilters {
  const filters = emptyListFilters();
  if (record === null || typeof record !== "object") return filters;
  const source = record as Record<string, unknown>;
  for (const key of LIST_FILTER_KEYS) {
    const value = source[key];
    if (typeof value === "string") filters[key] = value.slice(0, MAX_VALUE_LENGTH);
  }
  return filters;
}
