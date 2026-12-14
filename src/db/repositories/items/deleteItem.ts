import type { Database } from "bun:sqlite";

export function deleteItem(db: Database, id: number): boolean {
  const result = db.query("DELETE FROM items WHERE id = ?").run(id);
  return result.changes > 0;
}
