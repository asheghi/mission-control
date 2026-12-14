import type { Database } from "bun:sqlite";
import { NotFoundError } from "../../domain/errors/NotFoundError";
import { ValidationError } from "../../domain/errors/ValidationError";
import type { Actor } from "../../domain/types";
import { statusTimestamps } from "../../domain/transitions";
import { appendHistory } from "../../db/repositories/history/appendHistory";
import type { ItemColumnChanges, ItemRow } from "../../db/repositories/items";
import { getItemById } from "../../db/repositories/items/getItemById";
import { moveItemInBacklog } from "../../db/repositories/items/moveItemInBacklog";
import { updateItem as updateItemRow } from "../../db/repositories/items/updateItem";
import { listLabelsForItem } from "../../db/repositories/labels/listLabelsForItem";
import { setItemLabels } from "../../db/repositories/labels/setItemLabels";
import { replaceItemMentions } from "../../db/repositories/mentions/replaceItemMentions";
import { describeAssignee } from "./describeAssignee";
import { describeParent } from "./describeParent";
import { mentionIds } from "./mentionIds";
import { resolveLabelNames } from "./resolveLabelNames";
import { resolveOptionalAssignee } from "./resolveOptionalAssignee";
import { resolveOptionalParent } from "./resolveOptionalParent";
import type { ParsedItemPatch } from "./updateItemInputSchema";

interface HistoryDraft {
  readonly field: string;
  readonly oldValue: string | null;
  readonly newValue: string | null;
}

interface PendingChanges {
  readonly fields: ItemColumnChanges;
  readonly entries: HistoryDraft[];
  readonly changed: string[];
}

/** Collect the scalar (non-label) column changes a patch implies. */
function collectFieldChanges(
  db: Database,
  parsed: ParsedItemPatch,
  current: ItemRow,
  nextParent: number | null,
  nextType: ItemRow["work_item_type"],
  now: string,
): PendingChanges {
  const changes: PendingChanges = { fields: {}, entries: [], changed: [] };
  const record = (name: string, oldValue: string | null, newValue: string | null, historyField = name): void => {
    changes.changed.push(name);
    changes.entries.push({ field: historyField, oldValue, newValue });
  };
  if (parsed.title !== undefined && parsed.title !== current.title) {
    changes.fields.title = parsed.title;
    record("title", current.title, parsed.title);
  }
  if (parsed.body !== undefined && parsed.body !== current.body) {
    changes.fields.body = parsed.body;
    record("body", current.body, parsed.body);
  }
  if (parsed.status !== undefined && parsed.status !== current.status) {
    changes.fields.status = parsed.status;
    changes.fields.closedAt = statusTimestamps(current.status, parsed.status, current.closed_at, now).closedAt;
    record("status", current.status, parsed.status);
  }
  if (parsed.priority !== undefined && parsed.priority !== current.priority) {
    changes.fields.priority = parsed.priority;
    record("priority", String(current.priority), String(parsed.priority));
  }
  if (parsed.assigneeId !== undefined) {
    // Validate existence here (like createItem) so an unknown id surfaces
    // as 404 instead of a raw FOREIGN KEY constraint failure (500).
    const nextAssignee = resolveOptionalAssignee(db, parsed.assigneeId);
    if (nextAssignee !== current.assignee_id) {
      changes.fields.assigneeId = nextAssignee;
      record("assignee", describeAssignee(db, current.assignee_id), describeAssignee(db, nextAssignee));
    }
  }
  if (parsed.parentId !== undefined && nextParent !== current.parent_id) {
    changes.fields.parentId = nextParent;
    record("parent", describeParent(db, current.parent_id), describeParent(db, nextParent));
  }
  if (parsed.dueDate !== undefined && parsed.dueDate !== current.due_date) {
    changes.fields.dueDate = parsed.dueDate;
    record("dueDate", current.due_date, parsed.dueDate);
  }
  if (parsed.estimate !== undefined && parsed.estimate !== current.estimate) {
    changes.fields.estimate = parsed.estimate;
    record(
      "estimate",
      current.estimate === null ? null : String(current.estimate),
      parsed.estimate === null ? null : String(parsed.estimate),
    );
  }
  if (parsed.type !== undefined && nextType !== current.work_item_type) {
    changes.fields.workItemType = nextType;
    record("type", current.work_item_type, nextType);
  }
  return changes;
}

/** Replace an item's labels, queueing history for each add/remove; true when the set changed. */
function applyLabelPatch(db: Database, itemId: number, names: readonly string[], entries: HistoryDraft[]): boolean {
  const nextLabels = resolveLabelNames(db, names);
  const currentLabels = listLabelsForItem(db, itemId);
  const currentLabelIds = new Set(currentLabels.map((label) => label.id));
  const nextIds = nextLabels.map((label) => label.id);
  const nextIdSet = new Set(nextIds);
  for (const label of nextLabels) {
    if (!currentLabelIds.has(label.id)) {
      entries.push({ field: "label.added", oldValue: null, newValue: label.name });
    }
  }
  for (const existing of currentLabels) {
    if (!nextIdSet.has(existing.id)) {
      entries.push({ field: "label.removed", oldValue: existing.name, newValue: null });
    }
  }
  setItemLabels(db, itemId, nextIds);
  return nextIds.length !== currentLabelIds.size || [...nextIdSet].some((id) => !currentLabelIds.has(id));
}

/** The body of an item update; the caller owns the transaction. */
export function applyItemPatch(
  db: Database,
  actor: Actor,
  itemId: number,
  parsed: ParsedItemPatch,
  now: string,
): string[] {
  const current = getItemById(db, itemId);
  if (current === null) throw new NotFoundError("item", itemId);

  const nextParent = parsed.parentId !== undefined
    ? resolveOptionalParent(db, parsed.parentId, itemId)
    : current.parent_id;
  const nextType = parsed.type ?? current.work_item_type;
  if (nextType === "task" && nextParent === null) {
    throw new ValidationError("A Task must have a parent.");
  }

  const changes = collectFieldChanges(db, parsed, current, nextParent, nextType, now);
  const changed = changes.changed;

  let labelsChanged = false;
  if (parsed.labels !== undefined) {
    labelsChanged = applyLabelPatch(db, itemId, parsed.labels, changes.entries);
    if (labelsChanged) changed.push("labels");
  }

  if (parsed.parentId !== undefined && nextParent !== current.parent_id) {
    // A Task cannot be detached at the database boundary. When one atomic
    // service patch changes it away from Task and removes its parent, apply
    // the type first inside this same transaction, then perform the move.
    if (current.work_item_type === "task" && nextType !== "task" && parsed.type !== undefined) {
      updateItemRow(db, itemId, { workItemType: nextType }, now);
      delete changes.fields.workItemType;
    }
    moveItemInBacklog(db, { itemId, parentId: nextParent, beforeId: null });
    delete changes.fields.parentId;
  }
  if (changed.length === 0 && !labelsChanged) {
    return []; // No-op: no history, no timestamp churn.
  }

  updateItemRow(db, itemId, changes.fields, now);
  for (const entry of changes.entries) {
    appendHistory(db, {
      itemId,
      actorId: actor.participantId,
      field: entry.field,
      oldValue: entry.oldValue,
      newValue: entry.newValue,
      createdAt: now,
    });
  }
  if ("body" in parsed) {
    replaceItemMentions(db, itemId, mentionIds(db, parsed.body ?? ""), now);
  }
  return changed;
}
