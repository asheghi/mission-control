import { WORK_ITEM_TYPES } from "../../../../domain/types/WORK_ITEM_TYPES";
import type { Priority, WorkItemType } from "../../../../domain/types";
import { isRecord } from "../../../lib/isRecord";
import type { BoardAssignee, BoardItem, BoardLabel } from "../types";
import { isPositiveId } from "../../../lib/isPositiveId";
import { isWorkStatus } from "./isWorkStatus";
import { normalizeCommentCount } from "./normalizeCommentCount";

function boardPriority(value: unknown): Priority | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 3
    ? value as Priority
    : null;
}

function boardLabels(value: unknown): readonly BoardLabel[] | null {
  if (!Array.isArray(value)) return null;
  const labels: BoardLabel[] = [];
  for (const candidate of value as unknown[]) {
    if (!isRecord(candidate) || !isPositiveId(candidate.id) || typeof candidate.name !== "string") return null;
    labels.push({ id: candidate.id, name: candidate.name });
  }
  return labels;
}

function boardAssignee(value: unknown): BoardAssignee | null | undefined {
  if (value === null) return null;
  if (!isRecord(value)
    || !isPositiveId(value.id)
    || typeof value.name !== "string"
    || (value.kind !== "human" && value.kind !== "agent")) return undefined;
  return { id: value.id, name: value.name, kind: value.kind };
}

export function boardItem(value: unknown): BoardItem | null {
  if (!isRecord(value)
    || !isPositiveId(value.id)
    || typeof value.title !== "string"
    || !isWorkStatus(value.status)
    || typeof value.type !== "string"
    || !(WORK_ITEM_TYPES as readonly string[]).includes(value.type)
    || typeof value.backlogPosition !== "number"
    || !Number.isSafeInteger(value.backlogPosition)
    || value.backlogPosition < 0) return null;

  const priority = boardPriority(value.priority);
  const labels = boardLabels(value.labels);
  const assignee = boardAssignee(value.assignee);
  const commentCount = normalizeCommentCount(value.commentCount);
  if (priority === null || labels === null || assignee === undefined || commentCount === null) return null;

  return {
    id: value.id,
    title: value.title,
    status: value.status,
    type: value.type as WorkItemType,
    backlogPosition: value.backlogPosition,
    priority,
    labels,
    commentCount,
    assignee,
    // Planning fields are optional on the wire; absent reads as "not set".
    dueDate: typeof value.dueDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.dueDate) ? value.dueDate : null,
    estimate: typeof value.estimate === "number" && Number.isSafeInteger(value.estimate) && value.estimate >= 0 ? value.estimate : null,
  };
}
