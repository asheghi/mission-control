import { filtersFromRecord } from "./filtersFromRecord";
import { FILTERS_STORAGE_KEY } from "./FILTERS_STORAGE_KEY";
import type { FilterStorage } from "./types";

export function writeStoredFilters(storage: FilterStorage | null | undefined, filters: unknown): boolean {
  if (!storage) return false;
  try {
    storage.setItem(FILTERS_STORAGE_KEY, JSON.stringify(filtersFromRecord(filters)));
    return true;
  } catch {
    return false;
  }
}
