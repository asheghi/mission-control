import type { DetailComment } from "../types";
import { isRecord } from "./isRecord";
import { isId } from "./isId";
import { isTimestamp } from "./isTimestamp";
import { participantFromValue } from "./participantFromValue";

export function commentFromValue(value: unknown): DetailComment | null {
  if (!isRecord(value) || !isId(value.id) || typeof value.body !== "string" || !isTimestamp(value.createdAt)) return null;
  // `editedAt` is absent on servers that predate comment editing.
  const editedAt = value.editedAt === undefined || value.editedAt === null ? null : value.editedAt;
  if (editedAt !== null && !isTimestamp(editedAt)) return null;
  const author = participantFromValue(value.author);
  return author === null ? null : { id: value.id, author, body: value.body, createdAt: value.createdAt, editedAt };
}
