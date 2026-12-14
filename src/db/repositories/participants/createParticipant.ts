import type { Database } from "bun:sqlite";
import type { ParticipantKind } from "../../../domain/types";
import type { ParticipantRow } from "../participants";

export function createParticipant(
  db: Database,
  input: { readonly name: string; readonly kind: ParticipantKind; readonly avatarColor: string; readonly createdAt: string },
): ParticipantRow {
  const row = db
    .query(
      "INSERT INTO participants (name, kind, avatar_color, created_at) VALUES (?, ?, ?, ?) " +
        "RETURNING id, name, kind, avatar_color, created_at",
    )
    .get(input.name, input.kind, input.avatarColor, input.createdAt);
  return row as ParticipantRow;
}
