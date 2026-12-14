import type { Database } from "bun:sqlite";
import { NotFoundError } from "../../domain/errors/NotFoundError";
import type { toCommentDto } from "../dto/toCommentDto";

export function listJoinedComment(db: Database, commentId: number): Parameters<typeof toCommentDto>[0] {
  const row = db
    .query(
      "SELECT c.id, c.item_id, c.author_id, c.body, c.created_at, c.edited_at, p.name AS author_name, p.kind AS author_kind " +
        "FROM comments c JOIN participants p ON p.id = c.author_id WHERE c.id = ?",
    )
    .get(commentId);
  if (row === null) throw new NotFoundError("comment", commentId);
  return row as Parameters<typeof toCommentDto>[0];
}
