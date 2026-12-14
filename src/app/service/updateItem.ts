import { writeTransaction } from "../../db/database/writeTransaction";
import type { Actor } from "../../domain/types";
import { parseInput } from "../../domain/validation/parseInput";
import { applyItemPatch } from "./applyItemPatch";
import { buildDetail } from "./buildDetail";
import type { ServiceContext, UpdateItemResult } from "./types";
import { updateItemInputSchema } from "./updateItemInputSchema";

export function updateItem(ctx: ServiceContext, actor: Actor, itemId: number, patch: unknown): UpdateItemResult {
  const parsed = parseInput(updateItemInputSchema, patch);
  const now = ctx.clock.now();
  const changedFields = writeTransaction(ctx.db, () => applyItemPatch(ctx.db, actor, itemId, parsed, now));
  if (changedFields.length > 0) ctx.events?.publish("item.updated", itemId);
  return { ...buildDetail(ctx.db, itemId), changedFields };
}
