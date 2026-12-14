import type { ParticipantRow } from "../../db/repositories/participants";
import type { ParticipantDto } from "./types";

export function toParticipantDto(row: ParticipantRow): ParticipantDto {
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    avatarColor: row.avatar_color,
    createdAt: row.created_at,
  };
}
