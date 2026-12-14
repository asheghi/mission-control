import { z } from "zod";
import { writeTransaction } from "../../db/database/writeTransaction";
import { ValidationError } from "../../domain/errors/ValidationError";
import type { Actor } from "../../domain/types";
import { DEFAULT_CHILD_WORK_ITEM_TYPE } from "../../domain/types/DEFAULT_CHILD_WORK_ITEM_TYPE";
import { DEFAULT_TOP_LEVEL_WORK_ITEM_TYPE } from "../../domain/types/DEFAULT_TOP_LEVEL_WORK_ITEM_TYPE";
import { bodySchema } from "../../domain/validation/bodySchema";
import { dueDateSchema } from "../../domain/validation/dueDateSchema";
import { estimateSchema } from "../../domain/validation/estimateSchema";
import { labelNameSchema } from "../../domain/validation/labelNameSchema";
import { parseInput } from "../../domain/validation/parseInput";
import { positiveIdSchema } from "../../domain/validation/positiveIdSchema";
import { prioritySchema } from "../../domain/validation/prioritySchema";
import { titleSchema } from "../../domain/validation/titleSchema";
import { workItemTypeSchema } from "../../domain/validation/workItemTypeSchema";
import { appendHistory } from "../../db/repositories/history/appendHistory";
import { createItem as createItemRow } from "../../db/repositories/items/createItem";
import { setItemLabels } from "../../db/repositories/labels/setItemLabels";
import { replaceItemMentions } from "../../db/repositories/mentions/replaceItemMentions";
import { buildDetail } from "./buildDetail";
import { mentionIds } from "./mentionIds";
import { resolveLabelNames } from "./resolveLabelNames";
import { resolveOptionalAssignee } from "./resolveOptionalAssignee";
import { resolveOptionalParent } from "./resolveOptionalParent";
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
  const itemId = writeTransaction(db, () => {
    const assigneeId = resolveOptionalAssignee(db, parsed.assigneeId);
    const parentId = resolveOptionalParent(db, parsed.parentId);
    const type = parsed.type ?? (parentId === null ? DEFAULT_TOP_LEVEL_WORK_ITEM_TYPE : DEFAULT_CHILD_WORK_ITEM_TYPE);
    if (type === "task" && parentId === null) throw new ValidationError("A Task must have a parent.");
    const labels = parsed.labels.length > 0 ? resolveLabelNames(db, parsed.labels) : [];
    const row = createItemRow(db, {
      title: parsed.title,
      body: parsed.body,
      status: "todo",
      priority: parsed.priority,
      assigneeId,
      createdBy: actor.participantId,
      createdAt: now,
      updatedAt: now,
      closedAt: null,
      parentId,
      workItemType: type,
      dueDate: parsed.dueDate ?? null,
      estimate: parsed.estimate ?? null,
    });
    if (labels.length > 0) setItemLabels(db, row.id, labels.map((label) => label.id));
    replaceItemMentions(db, row.id, mentionIds(db, parsed.body), now);
    appendHistory(db, {
      itemId: row.id,
      actorId: actor.participantId,
      field: "created",
      oldValue: null,
      newValue: null,
      createdAt: now,
    });
    return row.id;
  });
  // Published only after the transaction committed.
  ctx.events?.publish("item.created", itemId);
  return buildDetail(db, itemId);
}
