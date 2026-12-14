import type { ListFilters } from "./types";

/** The empty filter set (also the reset target). */
export function emptyFilters(): ListFilters {
  return { status: "", type: "", assignee: "", label: "", q: "" };
}
