import type { Database } from "bun:sqlite";
import { resolveMentions } from "../../domain/mentions/resolveMentions";
import { listParticipants } from "../../db/repositories/participants/listParticipants";
import type { ParticipantRow } from "../../db/repositories/participants";

export function resolveMentionParticipants(db: Database, text: string): ParticipantRow[] {
  const candidates = listParticipants(db).map((row) => ({ name: row.name, value: row }));
  return resolveMentions(text, candidates);
}
