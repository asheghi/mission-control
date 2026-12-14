import type { Database } from "bun:sqlite";
import type { CommentRow } from "../comments";

export function createComment(
  db: Database,
  input: { readonly itemId: number; readonly authorId: number; readonly body: string; readonly createdAt: string },
): CommentRow {
  const row = db
    .query(
      "INSERT INTO comments (item_id, author_id, body, created_at) VALUES (?, ?, ?, ?) " +
        "RETURNING id, item_id, author_id, body, created_at",
    )
    .get(input.itemId, input.authorId, input.body, input.createdAt);
  return row as CommentRow;
}
