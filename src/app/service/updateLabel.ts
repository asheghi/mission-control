import { z } from "zod";
import { writeTransaction } from "../../db/database/writeTransaction";
import { ConflictError } from "../../domain/errors/ConflictError";
import { NotFoundError } from "../../domain/errors/NotFoundError";
import type { Actor } from "../../domain/types";
import { colorSchema } from "../../domain/validation/colorSchema";
import { labelNameSchema } from "../../domain/validation/labelNameSchema";
import { parseInput } from "../../domain/validation/parseInput";
import { positiveIdSchema } from "../../domain/validation/positiveIdSchema";
import { getLabelById } from "../../db/repositories/labels/getLabelById";
import { itemIdsWithLabel } from "../../db/repositories/labels/itemIdsWithLabel";
import { updateLabel as updateLabelRow } from "../../db/repositories/labels/updateLabel";
import type { LabelRow } from "../../db/repositories/labels";
import { toLabelDto } from "../dto/toLabelDto";
import type { LabelDto } from "../dto/types";
import { isUniqueViolation } from "./isUniqueViolation";
import type { ServiceContext } from "./types";

const updateLabelInputSchema = z
  .strictObject({ name: labelNameSchema.optional(), color: colorSchema.optional() })
  .refine((value) => Object.keys(value).length > 0, "Provide at least one field to update.");

export function updateLabel(ctx: ServiceContext, _actor: Actor, labelId: number, input: unknown): LabelDto {
  const { db } = ctx;
  parseInput(positiveIdSchema, labelId);
  const parsed = parseInput(updateLabelInputSchema, input);
  const affected = itemIdsWithLabel(db, labelId);
  let row: LabelRow | null;
  try {
    row = writeTransaction(db, () => {
      if (getLabelById(db, labelId) === null) throw new NotFoundError("label", labelId);
      return updateLabelRow(db, labelId, {
        ...(parsed.name !== undefined ? { name: parsed.name } : {}),
        ...(parsed.color !== undefined ? { color: parsed.color } : {}),
      });
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ConflictError("A label with that name already exists.");
    }
    throw error;
  }
  if (row === null) throw new NotFoundError("label", labelId);
  ctx.events?.publish("label.updated", null);
  for (const itemId of affected) ctx.events?.publish("item.updated", itemId);
  return toLabelDto(row);
}
