import { z } from "zod";
import { writeTransaction } from "../../db/database/writeTransaction";
import type { Actor } from "../../domain/types";
import { bodySchema } from "../../domain/validation/bodySchema";
import { dueDateSchema } from "../../domain/validation/dueDateSchema";
import { estimateSchema } from "../../domain/validation/estimateSchema";
import { labelNameSchema } from "../../domain/validation/labelNameSchema";
import { parseInput } from "../../domain/validation/parseInput";
import { positiveIdSchema } from "../../domain/validation/positiveIdSchema";
import { prioritySchema } from "../../domain/validation/prioritySchema";
import { titleSchema } from "../../domain/validation/titleSchema";
import { workItemTypeSchema } from "../../domain/validation/workItemTypeSchema";
import { buildDetail } from "./buildDetail";
import { insertItem } from "./insertItem";
import type { ItemDetailDto, ServiceContext } from "./types";

const createItemInputSchema = z.strictObject({
  title: titleSchema,
  body: bodySchema.optional().default(""),
  priority: prioritySchema.optional().default(2),
  assigneeId: positiveIdSchema.nullable().optional(),
  parentId: positiveIdSchema.nullable().optional(),
  // Optional for backward compatibility: an omitted type is inferred from the
  // parent, so existing callers keep working.
  type: workItemTypeSchema.optional(),
  labels: z.array(labelNameSchema).max(20).optional().default([]),
  dueDate: dueDateSchema.nullable().optional(),
  estimate: estimateSchema.nullable().optional(),
});

export function createItem(ctx: ServiceContext, actor: Actor, input: unknown): ItemDetailDto {
  const { db } = ctx;
  const parsed = parseInput(createItemInputSchema, input);
  const now = ctx.clock.now();
  const itemId = writeTransaction(db, () => insertItem(db, actor, parsed, now));
  // Published only after the transaction committed.
  ctx.events?.publish("item.created", itemId);
  return buildDetail(db, itemId);
}
