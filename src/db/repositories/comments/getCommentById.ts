import type { Database } from "bun:sqlite";
import type { CommentRow } from "../comments";

export function getCommentById(db: Database, id: number): CommentRow | null {
  const row = db
    .query("SELECT id, item_id, author_id, body, created_at, edited_at FROM comments WHERE id = ?")
    .get(id);
  return (row as CommentRow | null) ?? null;
}
