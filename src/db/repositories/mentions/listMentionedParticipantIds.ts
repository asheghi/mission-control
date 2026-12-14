import type { Database } from "bun:sqlite";

export function listMentionedParticipantIds(db: Database, itemId: number): number[] {
  const rows = db
    .query("SELECT DISTINCT participant_id FROM mentions WHERE item_id = ? ORDER BY participant_id")
    .all(itemId) as Array<{ participant_id: number }>;
  return rows.map((row) => row.participant_id);
}
