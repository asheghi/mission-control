import { WORK_ITEM_TYPES } from "../../../../domain/types/WORK_ITEM_TYPES";
import type { Priority, WorkItemType, WorkStatus } from "../../../../domain/types";
import { isPositiveId } from "../../../lib/isPositiveId";
import { isRecord } from "../../../lib/isRecord";
import { LIST_STATUSES } from "../listStatuses";
import type { ListAssignee, ListItem, ListLabel } from "../types";
import { isParticipantKind } from "./isParticipantKind";
import { labelFromValue } from "./labelFromValue";

function isWorkStatus(value: unknown): value is WorkStatus {
  return typeof value === "string" && LIST_STATUSES.some((status) => status === value);
}

function priorityFromValue(value: unknown): Priority | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 3
    ? value as Priority
    : null;
}

function assigneeFromValue(value: unknown): ListAssignee | null | undefined {
  if (value === null) return null;
  if (!isRecord(value)
    || !isPositiveId(value.id)
    || typeof value.name !== "string"
    || !isParticipantKind(value.kind)) return undefined;
  return { id: value.id, name: value.name, kind: value.kind };
}

export function itemFromValue(value: unknown): ListItem | null {
  if (!isRecord(value)
    || !isPositiveId(value.id)
    || typeof value.title !== "string"
    || !isWorkStatus(value.status)
    || typeof value.type !== "string"
    || !(WORK_ITEM_TYPES as readonly string[]).includes(value.type)
    || typeof value.backlogPosition !== "number"
    || !Number.isSafeInteger(value.backlogPosition)
    || value.backlogPosition < 0
    || !Array.isArray(value.labels)) return null;
  const priority = priorityFromValue(value.priority);
  const assignee = assigneeFromValue(value.assignee);
  if (priority === null || assignee === undefined) return null;
  const labels: ListLabel[] = [];
  for (const candidate of value.labels as unknown[]) {
    const label = labelFromValue(candidate);
    if (label === null) return null;
    labels.push(label);
  }
  return {
    id: value.id,
    title: value.title,
    status: value.status,
    type: value.type as WorkItemType,
    backlogPosition: value.backlogPosition,
    priority,
    assignee,
    labels,
  };
}
