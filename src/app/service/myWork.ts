import { z } from "zod";
import type { Actor } from "../../domain/types";
import { parseInput } from "../../domain/validation/parseInput";
import { workStatusSchema } from "../../domain/validation/workStatusSchema";
import { labelsForItems } from "../../db/repositories/labels/labelsForItems";
import { myWork as myWorkRows } from "../../db/repositories/items/myWork";
import { toItemDto } from "../dto/toItemDto";
import { toLabelDtos } from "./toLabelDtos";
import type { MyWorkResult, ServiceContext } from "./types";

const myWorkFilterSchema = z.strictObject({
  status: workStatusSchema.optional(),
  limit: z.number().int().min(1).max(100).optional().default(50),
  cursor: z.string().max(512).optional(),
});

export function myWork(ctx: ServiceContext, actor: Actor, filter: unknown = {}): MyWorkResult {
  const parsed = parseInput(myWorkFilterSchema, filter);
  const result = myWorkRows(ctx.db, actor.participantId, {
    ...(parsed.status !== undefined ? { status: parsed.status } : {}),
    limit: parsed.limit,
    cursor: parsed.cursor ?? null,
  });
  const labelMap = labelsForItems(ctx.db, result.items.map((row) => row.id));
  return {
    items: result.items.map((row) => ({
      item: toItemDto(row, toLabelDtos(labelMap.get(row.id) ?? [])),
      assigned: row.assigned === 1,
      mentioned: row.mentioned === 1,
    })),
    nextCursor: result.nextCursor,
  };
}
