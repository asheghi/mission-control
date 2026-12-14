import type { Database } from "bun:sqlite";
import type { ParticipantRow } from "../participants";

// Participant names are stored with COLLATE NOCASE, so this lookup is
// case-insensitive and is the canonical identity resolution.
export function getParticipantByName(db: Database, name: string): ParticipantRow | null {
  const row = db
    .query("SELECT id, name, kind, avatar_color, created_at FROM participants WHERE name = ?")
    .get(name);
  return (row as ParticipantRow | null) ?? null;
}
