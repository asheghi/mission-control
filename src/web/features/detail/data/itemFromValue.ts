import { WORK_ITEM_TYPES } from "../../../../domain/types/WORK_ITEM_TYPES";
import type { WorkItemType } from "../../../../domain/types";
import type { DetailItem, DetailLabel } from "../types";
import { isRecord } from "./isRecord";
import { isId } from "./isId";
import { isStatus } from "./isStatus";
import { isPriority } from "./isPriority";
import { isTimestamp } from "./isTimestamp";
import { participantFromValue } from "./participantFromValue";
import { dueDateFromValue } from "./dueDateFromValue";
import { estimateFromValue } from "./estimateFromValue";
import { labelFromValue } from "./labelFromValue";

export function itemFromValue(value: unknown): DetailItem | null {
  if (!isRecord(value) || !isId(value.id) || typeof value.title !== "string" || typeof value.body !== "string"
    || !isStatus(value.status) || !isPriority(value.priority)
    || typeof value.type !== "string" || !(WORK_ITEM_TYPES as readonly string[]).includes(value.type)
    || typeof value.backlogPosition !== "number" || !Number.isSafeInteger(value.backlogPosition) || value.backlogPosition < 0
    || !isTimestamp(value.createdAt)
    || !isTimestamp(value.updatedAt) || (value.closedAt !== null && !isTimestamp(value.closedAt))
    || (value.parentId !== undefined && value.parentId !== null && !isId(value.parentId)) || !Array.isArray(value.labels)) return null;
  const assignee = value.assignee === null ? null : participantFromValue(value.assignee);
  if (value.assignee !== null && assignee === null) return null;
  const dueDate = dueDateFromValue(value.dueDate);
  const estimate = estimateFromValue(value.estimate);
  if (dueDate === undefined || estimate === undefined) return null;
  const labels: DetailLabel[] = [];
  for (const candidate of value.labels) {
    const label = labelFromValue(candidate);
    if (label === null) return null;
    labels.push(label);
  }
  return {
    id: value.id,
    title: value.title,
    body: value.body,
    status: value.status,
    type: value.type as WorkItemType,
    backlogPosition: value.backlogPosition,
    priority: value.priority,
    assignee,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
    closedAt: value.closedAt,
    parentId: value.parentId === undefined ? null : value.parentId,
    labels,
    dueDate,
    estimate,
  };
}
