import type { ListFilters } from "../types";
import { LIST_FILTER_KEYS } from "./LIST_FILTER_KEYS";

export function hasActiveListFilters(filters: ListFilters): boolean {
  return LIST_FILTER_KEYS.some((key) => filters[key].trim() !== "");
}
