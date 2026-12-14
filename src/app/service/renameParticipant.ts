import { z } from "zod";
import { ConflictError } from "../../domain/errors/ConflictError";
import { NotFoundError } from "../../domain/errors/NotFoundError";
import type { Actor } from "../../domain/types";
import { handleSchema } from "../../domain/validation/handleSchema";
import { parseInput } from "../../domain/validation/parseInput";
import { getParticipantById } from "../../db/repositories/participants/getParticipantById";
import {
  updateParticipantName as updateParticipantNameRow,
} from "../../db/repositories/participants/updateParticipantName";
import { toParticipantDto } from "../dto/toParticipantDto";
import type { ParticipantDto } from "../dto/types";
import { isUniqueViolation } from "./isUniqueViolation";
import type { ServiceContext } from "./types";

const renameParticipantInputSchema = z.strictObject({ name: handleSchema });

export function renameParticipant(
  ctx: ServiceContext,
  _actor: Actor,
  participantId: number,
  input: unknown,
): ParticipantDto {
  const parsed = parseInput(renameParticipantInputSchema, input);
  const existing = getParticipantById(ctx.db, participantId);
  if (existing === null) {
    throw new NotFoundError("Participant", participantId);
  }
  try {
    const row = updateParticipantNameRow(ctx.db, participantId, parsed.name);
    if (row === null) {
      throw new NotFoundError("Participant", participantId);
    }
    ctx.events?.publish("participant.updated", null);
    return toParticipantDto(row);
  } catch (error) {
    if (error instanceof NotFoundError) throw error;
    if (isUniqueViolation(error)) {
      throw new ConflictError("A participant with that name already exists.");
    }
    throw error;
  }
}
