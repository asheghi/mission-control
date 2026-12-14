import { emptyFilters } from "./emptyFilters";
import { filtersFromRecord } from "./filtersFromRecord";
import { FILTERS_STORAGE_KEY } from "./FILTERS_STORAGE_KEY";
import type { FilterStorage, ListFilters } from "./types";

export function readStoredFilters(storage: FilterStorage | null | undefined): ListFilters {
  if (!storage) return emptyFilters();
  let raw: string | null;
  try {
    raw = storage.getItem(FILTERS_STORAGE_KEY);
  } catch {
    return emptyFilters(); // private mode / disabled storage
  }
  if (typeof raw !== "string" || raw === "") return emptyFilters();
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return emptyFilters();
  }
  return filtersFromRecord(parsed);
}
