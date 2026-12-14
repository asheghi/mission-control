import { isRecord } from "../../../lib/isRecord";
import type { BoardItem } from "../types";
import { boardItem } from "./boardItem";

export function boardItemsFromResponse(response: unknown): readonly BoardItem[] | null {
  if (!isRecord(response) || !Array.isArray(response.data)) return null;
  const items: BoardItem[] = [];
  for (const candidate of response.data as unknown[]) {
    const item = boardItem(candidate);
    if (item === null) return null;
    items.push(item);
  }
  return items;
}
