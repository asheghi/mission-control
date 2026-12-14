import { z } from "zod";
import type { Actor } from "../../domain/types";
import { dueDateSchema } from "../../domain/validation/dueDateSchema";
import { labelNameSchema } from "../../domain/validation/labelNameSchema";
import { parseInput } from "../../domain/validation/parseInput";
import { positiveIdSchema } from "../../domain/validation/positiveIdSchema";
import { workItemTypeSchema } from "../../domain/validation/workItemTypeSchema";
import { workStatusSchema } from "../../domain/validation/workStatusSchema";
import { listItems as listItemRows } from "../../db/repositories/items/listItems";
import { requireLabelByName } from "./requireLabelByName";
import { toItemDtos } from "./toItemDtos";
import type { ItemListResult, ServiceContext } from "./types";

const listItemsFilterSchema = z.strictObject({
  status: workStatusSchema.optional(),
  type: workItemTypeSchema.optional(),
  assigneeId: positiveIdSchema.optional(),
  unassigned: z.boolean().optional(),
  labelName: labelNameSchema.optional(),
  q: z.string().max(256).optional(),
  dueBefore: dueDateSchema.optional(),
  limit: z.number().int().min(1).max(100).optional().default(50),
  cursor: z.string().max(512).optional(),
});

export function listItems(ctx: ServiceContext, _actor: Actor, filter: unknown = {}): ItemListResult {
  const parsed = parseInput(listItemsFilterSchema, filter);
  const labelId = parsed.labelName !== undefined ? requireLabelByName(ctx.db, parsed.labelName).id : undefined;
  const result = listItemRows(ctx.db, {
    ...(parsed.status !== undefined ? { statusIn: [parsed.status] as const } : {}),
    ...(parsed.type !== undefined ? { typeIn: [parsed.type] as const } : {}),
    ...(parsed.assigneeId !== undefined ? { assigneeId: parsed.assigneeId } : {}),
    ...(parsed.unassigned !== undefined ? { unassigned: parsed.unassigned } : {}),
    ...(labelId !== undefined ? { labelId } : {}),
    ...(parsed.q !== undefined ? { q: parsed.q } : {}),
    ...(parsed.dueBefore !== undefined ? { dueBefore: parsed.dueBefore } : {}),
    limit: parsed.limit,
    cursor: parsed.cursor ?? null,
  });
  return { items: toItemDtos(ctx.db, result.items), nextCursor: result.nextCursor };
}
