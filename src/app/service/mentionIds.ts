import type { Database } from "bun:sqlite";
import { resolveMentionParticipants } from "./resolveMentionParticipants";

export function mentionIds(db: Database, text: string): number[] {
  return resolveMentionParticipants(db, text).map((participant) => participant.id);
}
