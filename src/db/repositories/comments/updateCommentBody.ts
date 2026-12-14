import type { Database } from "bun:sqlite";

export function updateCommentBody(db: Database, id: number, body: string, editedAt: string): boolean {
  return db.query("UPDATE comments SET body = ?, edited_at = ? WHERE id = ?").run(body, editedAt, id).changes > 0;
}
