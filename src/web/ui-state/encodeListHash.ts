import { isRecord } from "../api/isRecord";
import { FILTER_KEYS } from "./FILTER_KEYS";

/** `#/list?status=doing&q=parse` for the non-empty filters. */
export function encodeListHash(filters: unknown): string {
  const params = new URLSearchParams();
  for (const key of FILTER_KEYS) {
    const value = isRecord(filters) ? filters[key] : undefined;
    if (typeof value !== "string") continue;
    const trimmed = key === "q" ? value : value.trim();
    if (trimmed === "") continue;
    params.set(key, trimmed);
  }
  const query = params.toString();
  return query === "" ? "#/list" : `#/list?${query}`;
}
