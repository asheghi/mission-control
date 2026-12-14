import { z } from "zod";
import { writeTransaction } from "../../db/database/writeTransaction";
import { NotFoundError } from "../../domain/errors/NotFoundError";
import type { Actor } from "../../domain/types";
import { dueDateSchema } from "../../domain/validation/dueDateSchema";
import { estimateSchema } from "../../domain/validation/estimateSchema";
import { labelNameSchema } from "../../domain/validation/labelNameSchema";
import { parseInput } from "../../domain/validation/parseInput";
import { positiveIdSchema } from "../../domain/validation/positiveIdSchema";
import { prioritySchema } from "../../domain/validation/prioritySchema";
import { workItemTypeSchema } from "../../domain/validation/workItemTypeSchema";
import { workStatusSchema } from "../../domain/validation/workStatusSchema";
import { getItemById } from "../../db/repositories/items/getItemById";
import { getLabelByName } from "../../db/repositories/labels/getLabelByName";
import { listLabelsForItem } from "../../db/repositories/labels/listLabelsForItem";
import { applyItemPatch } from "./applyItemPatch";
import { resolveLabelNames } from "./resolveLabelNames";
import type { BulkUpdateResult, ServiceContext } from "./types";
import type { ParsedItemPatch } from "./updateItemInputSchema";

/** Most items one bulk update may touch; large enough for a filtered page. */
const BULK_UPDATE_MAX_ITEMS = 200;

/**
 * One patch applied to many items atomically. Title, body, and parent are
 * deliberately absent: those are per-item edits, and a bulk rename or reparent
 * is far more likely a mistake than an intent. Labels are expressed as deltas
 * so a bulk "add label" never erases the labels an item already had.
 */
const bulkUpdateItemsInputSchema = z.strictObject({
  ids: z.array(positiveIdSchema).min(1).max(BULK_UPDATE_MAX_ITEMS),
  patch: z
    .strictObject({
      status: workStatusSchema.optional(),
      priority: prioritySchema.optional(),
      assigneeId: positiveIdSchema.nullable().optional(),
      type: workItemTypeSchema.optional(),
      dueDate: dueDateSchema.nullable().optional(),
      estimate: estimateSchema.nullable().optional(),
      addLabels: z.array(labelNameSchema).max(20).optional(),
      removeLabels: z.array(labelNameSchema).max(20).optional(),
    })
    .refine((value) => Object.keys(value).length > 0, "Provide at least one field to update."),
});

/**
 * Apply one patch to many items in a single transaction: either every item
 * changes or none does, so a half-applied bulk edit can never be left behind
 * by an unknown id or an invalid combination on one row.
 */
export function bulkUpdateItems(ctx: ServiceContext, actor: Actor, input: unknown): BulkUpdateResult {
  const { db } = ctx;
  const parsed = parseInput(bulkUpdateItemsInputSchema, input);
  const ids = [...new Set(parsed.ids)];
  const { addLabels, removeLabels, ...fields } = parsed.patch;
  const now = ctx.clock.now();
  const updated = writeTransaction(db, () => {
    const addIds = new Set(addLabels !== undefined ? resolveLabelNames(db, addLabels).map((label) => label.id) : []);
    const removeIds = new Set(removeLabels !== undefined ? resolveLabelNames(db, removeLabels).map((label) => label.id) : []);
    return ids.map((id) => {
      let patchForItem: ParsedItemPatch = fields;
      if (addIds.size > 0 || removeIds.size > 0) {
        if (getItemById(db, id) === null) throw new NotFoundError("item", id);
        const current = listLabelsForItem(db, id);
        const next = current.filter((label) => !removeIds.has(label.id)).map((label) => label.name);
        const present = new Set(current.map((label) => label.id));
        for (const name of addLabels ?? []) {
          const label = getLabelByName(db, name);
          if (label !== null && !present.has(label.id) && !removeIds.has(label.id)) {
            next.push(label.name);
            present.add(label.id);
          }
        }
        patchForItem = { ...fields, labels: next };
      }
      return { id, changedFields: applyItemPatch(db, actor, id, patchForItem, now) };
    });
  });
  for (const entry of updated) {
    if (entry.changedFields.length > 0) ctx.events?.publish("item.updated", entry.id);
  }
  return { updated };
}
