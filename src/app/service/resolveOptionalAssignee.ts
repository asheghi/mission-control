import type { Database } from "bun:sqlite";
import { NotFoundError } from "../../domain/errors/NotFoundError";
import { getParticipantById } from "../../db/repositories/participants/getParticipantById";

export function resolveOptionalAssignee(db: Database, assigneeId: number | null | undefined): number | null {
  if (assigneeId === undefined || assigneeId === null) return null;
  const participant = getParticipantById(db, assigneeId);
  if (participant === null) throw new NotFoundError("participant", assigneeId);
  return participant.id;
}
