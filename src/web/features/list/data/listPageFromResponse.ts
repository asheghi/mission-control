import { isRecord } from "../../../lib/isRecord";
import type { ListItem, ListPage } from "../types";
import { itemFromValue } from "./itemFromValue";

function isCanonicalCursor(value: unknown): value is string {
  return typeof value === "string"
    && value.length > 0
    && value.length <= 2_048
    && /^[\x21-\x7e]+$/.test(value);
}

export function listPageFromResponse(response: unknown): ListPage | null {
  if (!isRecord(response) || !Array.isArray(response.data) || !isRecord(response.meta)) return null;
  const cursor = response.meta.nextCursor;
  if (cursor !== null && !isCanonicalCursor(cursor)) return null;
  const items: ListItem[] = [];
  const pageIds = new Set<number>();
  for (const candidate of response.data as unknown[]) {
    const item = itemFromValue(candidate);
    if (item === null || pageIds.has(item.id)) return null;
    pageIds.add(item.id);
    items.push(item);
  }
  return { items, nextCursor: cursor };
}
