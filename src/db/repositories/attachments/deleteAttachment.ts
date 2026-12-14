import type { Database } from "bun:sqlite";

/**
 * Delete an attachment. The blob-deletion queue is filled by a trigger on this
 * table, so the object is scheduled for removal inside this same transaction
 * whether the row goes directly, through an item delete, or through a comment
 * cascade. Returns false when the row was already gone.
 */
export function deleteAttachment(db: Database, id: number): boolean {
  const result = db.query("DELETE FROM attachments WHERE id = ?").run(id);
  return result.changes > 0;
}
