import { z } from "zod";
import { writeTransaction } from "../../db/database/writeTransaction";
import { NotFoundError } from "../../domain/errors/NotFoundError";
import { ValidationError } from "../../domain/errors/ValidationError";
import type { Actor } from "../../domain/types";
import { parseInput } from "../../domain/validation/parseInput";
import { positiveIdSchema } from "../../domain/validation/positiveIdSchema";
import { appendHistory } from "../../db/repositories/history/appendHistory";
import { getItemById } from "../../db/repositories/items/getItemById";
import { moveItemInBacklog } from "../../db/repositories/items/moveItemInBacklog";
import { updateItem as updateItemRow } from "../../db/repositories/items/updateItem";
import { buildDetail } from "./buildDetail";
import { describeParent } from "./describeParent";
import { listBacklog } from "./listBacklog";
import { resolveOptionalParent } from "./resolveOptionalParent";
import type { ReorderItemResult, ServiceContext } from "./types";

const reorderItemInputSchema = z.strictObject({
  // null (or omitted) means the top level.
  parentId: positiveIdSchema.nullable().optional(),
  // Insert immediately before this sibling; omitted appends to the end.
  beforeId: positiveIdSchema.nullable().optional(),
});

export function reorderItem(ctx: ServiceContext, actor: Actor, itemId: number, input: unknown): ReorderItemResult {
  const { db } = ctx;
  parseInput(positiveIdSchema, itemId);
  const parsed = parseInput(reorderItemInputSchema, input);
  const current = getItemById(db, itemId);
  if (current === null) throw new NotFoundError("item", itemId);
  const parentId = resolveOptionalParent(db, parsed.parentId ?? null, itemId);
  if (current.work_item_type === "task" && parentId === null) {
    throw new ValidationError("A Task must have a parent.");
  }
  const now = ctx.clock.now();
  const result = writeTransaction(db, () => {
    const moved = moveItemInBacklog(db, {
      itemId,
      parentId,
      beforeId: parsed.beforeId ?? null,
    });
    updateItemRow(db, itemId, {}, now);
    if (current.parent_id !== parentId) {
      appendHistory(db, {
        itemId,
        actorId: actor.participantId,
        field: "parent",
        oldValue: describeParent(db, current.parent_id),
        newValue: describeParent(db, parentId),
        createdAt: now,
      });
    }
    appendHistory(db, {
      itemId,
      actorId: actor.participantId,
      field: "backlogPosition",
      oldValue: String(current.backlog_position),
      newValue: String(moved.backlogPosition),
      createdAt: now,
    });
    return moved;
  });
  ctx.events?.publish("item.updated", itemId);
  const all = listBacklog(ctx, actor);
  return {
    item: buildDetail(db, itemId).item,
    itemId,
    parentId,
    backlogPosition: result.backlogPosition,
    changedFields: current.parent_id === parentId ? ["backlogPosition"] : ["parent", "backlogPosition"],
    siblings: all.filter((item) => item.parentId === parentId),
    previousSiblings: current.parent_id === parentId ? [] : all.filter((item) => item.parentId === current.parent_id),
  };
}
