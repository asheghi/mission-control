import type { Database } from "bun:sqlite";

/** Replaces mentions for a single comment; caller wraps in the mutation transaction. */
export function replaceCommentMentions(
  db: Database,
  itemId: number,
  commentId: number,
  participantIds: readonly number[],
  createdAt: string,
): void {
  db.query("DELETE FROM mentions WHERE comment_id = ?").run(commentId);
  const insert = db.query(
    "INSERT OR IGNORE INTO mentions (item_id, comment_id, participant_id, created_at) VALUES (?, ?, ?, ?)",
  );
  for (const participantId of participantIds) {
    insert.run(itemId, commentId, participantId, createdAt);
  }
}
