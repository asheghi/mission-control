import type { Database } from "bun:sqlite";
import { createParticipant } from "../../../src/db/repositories/participants/createParticipant";

export function makeParticipant(db: Database, name: string, kind: "human" | "agent" = "human") {
  return createParticipant(db, { name, kind, avatarColor: "#101010", createdAt: "2026-01-01T00:00:00.000Z" });
}
