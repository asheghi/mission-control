import type { BacklogItem } from "../types";
import type { BacklogPage } from "../data";
import { record } from "./record";
import { item } from "./item";

export function backlogPageFromResponse(value: unknown): BacklogPage | null {
  if (!record(value) || !Array.isArray(value.data)) return null;
  const nextCursor = record(value.meta) ? value.meta.nextCursor ?? null : null;
  if (nextCursor !== null && (typeof nextCursor !== "string" || nextCursor.length === 0 || nextCursor.length > 2_048)) return null;
  const result: BacklogItem[] = [];
  const ids = new Set<number>();
  for (const candidate of value.data) {
    const parsed = item(candidate);
    if (parsed === null || ids.has(parsed.id)) return null;
    ids.add(parsed.id);
    result.push(parsed);
  }
  return { items: result, nextCursor };
}
