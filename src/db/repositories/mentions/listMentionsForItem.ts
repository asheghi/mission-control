import type { Database } from "bun:sqlite";
import type { MentionRow } from "../mentions";

export function listMentionsForItem(db: Database, itemId: number): MentionRow[] {
  const rows = db
    .query(
      "SELECT id, item_id, comment_id, participant_id, created_at FROM mentions WHERE item_id = ? ORDER BY id",
    )
    .all(itemId);
  return rows as MentionRow[];
}
