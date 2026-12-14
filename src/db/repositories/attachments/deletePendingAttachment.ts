import type { Database } from "bun:sqlite";

export function deletePendingAttachment(db: Database, id: number): boolean {
  const result = db.query("DELETE FROM attachments WHERE id = ? AND state = 'pending'").run(id);
  return result.changes > 0;
}
