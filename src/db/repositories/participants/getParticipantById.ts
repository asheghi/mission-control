import type { Database } from "bun:sqlite";
import type { ParticipantRow } from "../participants";

export function getParticipantById(db: Database, id: number): ParticipantRow | null {
  const row = db
    .query("SELECT id, name, kind, avatar_color, created_at FROM participants WHERE id = ?")
    .get(id);
  return (row as ParticipantRow | null) ?? null;
}
