import { LIST_FILTER_KEYS } from "../filters/LIST_FILTER_KEYS";
import type { ListFilters } from "../types";

export function filterQueryKey(filters: ListFilters): string {
  return JSON.stringify(LIST_FILTER_KEYS.map((key) => filters[key]));
}
