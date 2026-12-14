import type { DetailItem } from "../types";
import { isRecord } from "./isRecord";
import { itemFromValue } from "./itemFromValue";

/** Parse the item a PATCH /api/items/:id returns, from `{ data: item }`. */
export function itemFromDetailResponse(response: unknown): DetailItem | null {
  if (!isRecord(response)) return null;
  return itemFromValue(response.data);
}
