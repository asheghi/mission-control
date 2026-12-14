import type { Database } from "bun:sqlite";

/** Replaces item-body mentions; caller wraps in the mutation transaction. */
export function replaceItemMentions(
  db: Database,
  itemId: number,
  participantIds: readonly number[],
  createdAt: string,
): void {
  db.query("DELETE FROM mentions WHERE item_id = ? AND comment_id IS NULL").run(itemId);
  const insert = db.query(
    "INSERT OR IGNORE INTO mentions (item_id, comment_id, participant_id, created_at) VALUES (?, NULL, ?, ?)",
  );
  for (const participantId of participantIds) {
    insert.run(itemId, participantId, createdAt);
  }
}
