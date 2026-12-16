import { z } from "zod";
import type { Actor } from "../../domain/types";
import { dueDateSchema } from "../../domain/validation/dueDateSchema";
import { labelNameSchema } from "../../domain/validation/labelNameSchema";
import { parseInput } from "../../domain/validation/parseInput";
import { instantSchema } from "../../domain/validation/instantSchema";
import { itemSortSchema } from "../../domain/validation/itemSortSchema";
import { prioritySchema } from "../../domain/validation/prioritySchema";
import { parseItemSort } from "../../domain/sort/parseItemSort";
import { positiveIdSchema } from "../../domain/validation/positiveIdSchema";
import { workItemTypeSchema } from "../../domain/validation/workItemTypeSchema";
import { workStatusSchema } from "../../domain/validation/workStatusSchema";
import { listItems as listItemRows } from "../../db/repositories/items/listItems";
import { requireLabelByName } from "./requireLabelByName";
import { toItemDtos } from "./toItemDtos";
import type { ItemListResult, ServiceContext } from "./types";

/** One value, or several (any of them matches). */
function oneOrMany<T extends z.ZodType>(schema: T) {
  return z.union([schema, z.array(schema).min(1).max(8)]).optional();
}

function many<T>(value: T | readonly T[] | undefined): readonly T[] | undefined {
  if (value === undefined) return undefined;
  return Array.isArray(value) ? value : [value as T];
}

const listItemsFilterSchema = z.strictObject({
  status: oneOrMany(workStatusSchema),
  type: oneOrMany(workItemTypeSchema),
  priority: oneOrMany(prioritySchema),
  assigneeId: positiveIdSchema.optional(),
  unassigned: z.boolean().optional(),
  labelName: labelNameSchema.optional(),
  q: z.string().max(256).optional(),
  dueBefore: dueDateSchema.optional(),
  dueFrom: dueDateSchema.optional(),
  dueTo: dueDateSchema.optional(),
  hasDueDate: z.boolean().optional(),
  createdAfter: instantSchema.optional(),
  createdBefore: instantSchema.optional(),
  updatedAfter: instantSchema.optional(),
  updatedBefore: instantSchema.optional(),
  sort: itemSortSchema.optional(),
  limit: z.number().int().min(1).max(100).optional().default(50),
  cursor: z.string().max(512).optional(),
});

export function listItems(ctx: ServiceContext, _actor: Actor, filter: unknown = {}): ItemListResult {
  const parsed = parseInput(listItemsFilterSchema, filter);
  const labelId = parsed.labelName !== undefined ? requireLabelByName(ctx.db, parsed.labelName).id : undefined;
  const statusIn = many(parsed.status);
  const typeIn = many(parsed.type);
  const priorityIn = many(parsed.priority);
  const sort = parsed.sort !== undefined ? parseItemSort(parsed.sort) : null;
  const result = listItemRows(ctx.db, {
    ...(statusIn !== undefined ? { statusIn } : {}),
    ...(typeIn !== undefined ? { typeIn } : {}),
    ...(priorityIn !== undefined ? { priorityIn } : {}),
    ...(parsed.assigneeId !== undefined ? { assigneeId: parsed.assigneeId } : {}),
    ...(parsed.unassigned !== undefined ? { unassigned: parsed.unassigned } : {}),
    ...(labelId !== undefined ? { labelId } : {}),
    ...(parsed.q !== undefined ? { q: parsed.q } : {}),
    ...(parsed.dueBefore !== undefined ? { dueBefore: parsed.dueBefore } : {}),
    ...(parsed.dueFrom !== undefined ? { dueFrom: parsed.dueFrom } : {}),
    ...(parsed.dueTo !== undefined ? { dueTo: parsed.dueTo } : {}),
    ...(parsed.hasDueDate !== undefined ? { hasDueDate: parsed.hasDueDate } : {}),
    ...(parsed.createdAfter !== undefined ? { createdAfter: parsed.createdAfter } : {}),
    ...(parsed.createdBefore !== undefined ? { createdBefore: parsed.createdBefore } : {}),
    ...(parsed.updatedAfter !== undefined ? { updatedAfter: parsed.updatedAfter } : {}),
    ...(parsed.updatedBefore !== undefined ? { updatedBefore: parsed.updatedBefore } : {}),
    ...(sort !== null ? { sort } : {}),
    limit: parsed.limit,
    cursor: parsed.cursor ?? null,
  });
  return { items: toItemDtos(ctx.db, result.items), nextCursor: result.nextCursor };
}
