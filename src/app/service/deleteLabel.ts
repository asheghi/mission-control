import { writeTransaction } from "../../db/database/writeTransaction";
import { NotFoundError } from "../../domain/errors/NotFoundError";
import type { Actor } from "../../domain/types";
import { parseInput } from "../../domain/validation/parseInput";
import { positiveIdSchema } from "../../domain/validation/positiveIdSchema";
import { appendHistory } from "../../db/repositories/history/appendHistory";
import { updateItem as updateItemRow } from "../../db/repositories/items/updateItem";
import { deleteLabel as deleteLabelRow } from "../../db/repositories/labels/deleteLabel";
import { getLabelById } from "../../db/repositories/labels/getLabelById";
import { itemIdsWithLabel } from "../../db/repositories/labels/itemIdsWithLabel";
import type { ServiceContext } from "./types";

/**
 * Removes a label everywhere. Each item that carried it records the removal
 * in its own history, so the change is explained where it is noticed.
 */
export function deleteLabel(ctx: ServiceContext, actor: Actor, labelId: number): void {
  const { db } = ctx;
  parseInput(positiveIdSchema, labelId);
  const now = ctx.clock.now();
  const affected = writeTransaction(db, () => {
    const label = getLabelById(db, labelId);
    if (label === null) throw new NotFoundError("label", labelId);
    const itemIds = itemIdsWithLabel(db, labelId);
    for (const itemId of itemIds) {
      appendHistory(db, {
        itemId,
        actorId: actor.participantId,
        field: "label.removed",
        oldValue: label.name,
        newValue: null,
        createdAt: now,
      });
      updateItemRow(db, itemId, {}, now);
    }
    deleteLabelRow(db, labelId);
    return itemIds;
  });
  ctx.events?.publish("label.deleted", null);
  for (const itemId of affected) ctx.events?.publish("item.updated", itemId);
}
