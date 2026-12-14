import type { Database } from "bun:sqlite";
import { ValidationError } from "../../domain/errors/ValidationError";
import type { Actor, Priority, WorkItemType } from "../../domain/types";
import { DEFAULT_CHILD_WORK_ITEM_TYPE } from "../../domain/types/DEFAULT_CHILD_WORK_ITEM_TYPE";
import { DEFAULT_TOP_LEVEL_WORK_ITEM_TYPE } from "../../domain/types/DEFAULT_TOP_LEVEL_WORK_ITEM_TYPE";
import { appendHistory } from "../../db/repositories/history/appendHistory";
import { createItem as createItemRow } from "../../db/repositories/items/createItem";
import { setItemLabels } from "../../db/repositories/labels/setItemLabels";
import { replaceItemMentions } from "../../db/repositories/mentions/replaceItemMentions";
import { mentionIds } from "./mentionIds";
import { resolveLabelNames } from "./resolveLabelNames";
import { resolveOptionalAssignee } from "./resolveOptionalAssignee";
import { resolveOptionalParent } from "./resolveOptionalParent";

export interface InsertItemInput {
  readonly title: string;
  readonly body: string;
  readonly priority: Priority;
  readonly assigneeId?: number | null | undefined;
  readonly parentId?: number | null | undefined;
  readonly type?: WorkItemType | undefined;
  readonly labels: readonly string[];
  readonly dueDate?: string | null | undefined;
  readonly estimate?: number | null | undefined;
}

/**
 * Writes one new item with its labels, mentions, and "created" history row.
 * The caller owns the transaction and publishes events after it commits, so
 * several inserts can share one all-or-nothing transaction.
 */
export function insertItem(db: Database, actor: Actor, input: InsertItemInput, now: string): number {
  const assigneeId = resolveOptionalAssignee(db, input.assigneeId);
  const parentId = resolveOptionalParent(db, input.parentId);
  const type = input.type ?? (parentId === null ? DEFAULT_TOP_LEVEL_WORK_ITEM_TYPE : DEFAULT_CHILD_WORK_ITEM_TYPE);
  if (type === "task" && parentId === null) throw new ValidationError("A Task must have a parent.");
  const labels = input.labels.length > 0 ? resolveLabelNames(db, input.labels) : [];
  const row = createItemRow(db, {
    title: input.title,
    body: input.body,
    status: "todo",
    priority: input.priority,
    assigneeId,
    createdBy: actor.participantId,
    createdAt: now,
    updatedAt: now,
    closedAt: null,
    parentId,
    workItemType: type,
    dueDate: input.dueDate ?? null,
    estimate: input.estimate ?? null,
  });
  if (labels.length > 0) setItemLabels(db, row.id, labels.map((label) => label.id));
  replaceItemMentions(db, row.id, mentionIds(db, input.body), now);
  appendHistory(db, {
    itemId: row.id,
    actorId: actor.participantId,
    field: "created",
    oldValue: null,
    newValue: null,
    createdAt: now,
  });
  return row.id;
}
