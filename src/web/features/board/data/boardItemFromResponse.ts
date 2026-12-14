import { isRecord } from "../../../lib/isRecord";
import type { BoardItem } from "../types";
import { boardItem } from "./boardItem";

export function boardItemFromResponse(response: unknown): BoardItem | null {
  if (!isRecord(response) || !isRecord(response.data)) return null;
  return boardItem(response.data.item);
}
