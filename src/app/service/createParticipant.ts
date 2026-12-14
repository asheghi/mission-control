import { z } from "zod";
import { ConflictError } from "../../domain/errors/ConflictError";
import type { Actor } from "../../domain/types";
import { colorSchema } from "../../domain/validation/colorSchema";
import { handleSchema } from "../../domain/validation/handleSchema";
import { parseInput } from "../../domain/validation/parseInput";
import { participantKindSchema } from "../../domain/validation/participantKindSchema";
import {
  createParticipant as createParticipantRow,
} from "../../db/repositories/participants/createParticipant";
import { listParticipants } from "../../db/repositories/participants/listParticipants";
import { toParticipantDto } from "../dto/toParticipantDto";
import type { ParticipantDto } from "../dto/types";
import { isUniqueViolation } from "./isUniqueViolation";
import type { ServiceContext } from "./types";

const AVATAR_PALETTE = ["#3B82F6", "#EF4444", "#10B981", "#F59E0B", "#8B5CF6", "#EC4899"] as const;

const createParticipantInputSchema = z.strictObject({
  name: handleSchema,
  kind: participantKindSchema,
  avatarColor: colorSchema.optional(),
});

export function createParticipant(ctx: ServiceContext, _actor: Actor, input: unknown): ParticipantDto {
  const parsed = parseInput(createParticipantInputSchema, input);
  const now = ctx.clock.now();
  const count = listParticipants(ctx.db).length;
  const color = parsed.avatarColor ?? AVATAR_PALETTE[count % AVATAR_PALETTE.length] ?? "#6B7280";
  try {
    const row = createParticipantRow(ctx.db, {
      name: parsed.name,
      kind: parsed.kind,
      avatarColor: color,
      createdAt: now,
    });
    ctx.events?.publish("participant.created", null);
    return toParticipantDto(row);
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ConflictError("A participant with that name already exists.");
    }
    throw error;
  }
}
