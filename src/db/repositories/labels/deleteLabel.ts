import type { Database } from "bun:sqlite";

/** Deletes the label; its item assignments go with it by cascade. */
export function deleteLabel(db: Database, id: number): boolean {
  return db.query("DELETE FROM labels WHERE id = ?").run(id).changes > 0;
}
