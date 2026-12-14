import type { Database } from "bun:sqlite";
import type { ParticipantRow } from "../participants";

export function listParticipants(db: Database): ParticipantRow[] {
  const rows = db
    .query("SELECT id, name, kind, avatar_color, created_at FROM participants ORDER BY name")
    .all();
  return rows as ParticipantRow[];
}
