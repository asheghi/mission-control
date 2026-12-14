import type { CommentJoinedRow } from "../../db/repositories/comments";
import type { CommentDto } from "./types";

export function toCommentDto(row: CommentJoinedRow): CommentDto {
  return {
    id: row.id,
    itemId: row.item_id,
    author: { id: row.author_id, name: row.author_name, kind: row.author_kind },
    body: row.body,
    createdAt: row.created_at,
    editedAt: row.edited_at ?? null,
  };
}
