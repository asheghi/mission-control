import type { Database } from "bun:sqlite";

export function deleteComment(db: Database, id: number): boolean {
  return db.query("DELETE FROM comments WHERE id = ?").run(id).changes > 0;
}
