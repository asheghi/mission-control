import { z } from "zod";
import { ConflictError } from "../../domain/errors/ConflictError";
import type { Actor } from "../../domain/types";
import { colorSchema } from "../../domain/validation/colorSchema";
import { labelNameSchema } from "../../domain/validation/labelNameSchema";
import { parseInput } from "../../domain/validation/parseInput";
import { createLabel as createLabelRow } from "../../db/repositories/labels/createLabel";
import { toLabelDto } from "../dto/toLabelDto";
import type { LabelDto } from "../dto/types";
import { isUniqueViolation } from "./isUniqueViolation";
import type { ServiceContext } from "./types";

const createLabelInputSchema = z.strictObject({ name: labelNameSchema, color: colorSchema });

export function createLabel(ctx: ServiceContext, _actor: Actor, input: unknown): LabelDto {
  const parsed = parseInput(createLabelInputSchema, input);
  const now = ctx.clock.now();
  try {
    const row = createLabelRow(ctx.db, { name: parsed.name, color: parsed.color, createdAt: now });
    ctx.events?.publish("label.created", null);
    return toLabelDto(row);
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ConflictError("A label with that name already exists.");
    }
    throw error;
  }
}
