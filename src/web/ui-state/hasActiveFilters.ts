import { isRecord } from "../api/isRecord";
import { FILTER_KEYS } from "./FILTER_KEYS";

/** True when at least one filter narrows the list. */
export function hasActiveFilters(filters: unknown): boolean {
  return FILTER_KEYS.some((key) => {
    const value = isRecord(filters) ? filters[key] : undefined;
    return typeof value === "string" && value !== "";
  });
}
