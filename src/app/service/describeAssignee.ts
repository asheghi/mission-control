import type { Database } from "bun:sqlite";
import { getParticipantById } from "../../db/repositories/participants/getParticipantById";

export function describeAssignee(db: Database, assigneeId: number | null): string {
  if (assigneeId === null) return "(unassigned)";
  return getParticipantById(db, assigneeId)?.name ?? "(unassigned)";
}
