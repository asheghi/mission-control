import type { DetailComment } from "../types";
import { isRecord } from "./isRecord";
import { commentFromValue } from "./commentFromValue";

export function commentFromResponse(response: unknown): DetailComment | null {
  if (!isRecord(response) || !isRecord(response.data)) return null;
  return commentFromValue(response.data.comment);
}
