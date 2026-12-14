import { WORK_ITEM_TYPES } from "../../../../domain/types/WORK_ITEM_TYPES";
import { WORK_STATUSES } from "../../../../domain/types/WORK_STATUSES";
import type { Priority, WorkItemType, WorkStatus } from "../../../../domain/types";
import type { BacklogItem } from "../types";
import { record } from "./record";
import { id } from "./id";

export function item(value: unknown): BacklogItem | null {
  if (!record(value) || !id(value.id) || typeof value.title !== "string"
    || typeof value.type !== "string" || !(WORK_ITEM_TYPES as readonly string[]).includes(value.type)
    || typeof value.status !== "string" || !(WORK_STATUSES as readonly string[]).includes(value.status) || value.status === "done"
    || typeof value.priority !== "number" || ![0, 1, 2, 3].includes(value.priority)
    || typeof value.backlogPosition !== "number" || !Number.isSafeInteger(value.backlogPosition) || value.backlogPosition < 0
    || (value.parentId !== undefined && value.parentId !== null && !id(value.parentId)) || !Array.isArray(value.labels)) return null;
  const labels: Array<{ id: number; name: string; color: string }> = [];
  for (const candidate of value.labels) {
    if (!record(candidate) || !id(candidate.id) || typeof candidate.name !== "string") return null;
    labels.push({ id: candidate.id, name: candidate.name, color: typeof candidate.color === "string" ? candidate.color : "" });
  }
  let assignee: BacklogItem["assignee"] = null;
  if (value.assignee !== null) {
    if (!record(value.assignee) || !id(value.assignee.id) || typeof value.assignee.name !== "string"
      || (value.assignee.kind !== "human" && value.assignee.kind !== "agent")) return null;
    assignee = { id: value.assignee.id, name: value.assignee.name, kind: value.assignee.kind };
  }
  return {
    id: value.id,
    title: value.title,
    type: value.type as WorkItemType,
    status: value.status as WorkStatus,
    priority: value.priority as Priority,
    parentId: value.parentId === undefined ? null : value.parentId,
    backlogPosition: value.backlogPosition,
    assignee,
    labels,
    // Planning fields are optional on the wire: an older server, or a fixture,
    // that omits them reads as "not set" rather than as a malformed row.
    dueDate: typeof value.dueDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.dueDate) ? value.dueDate : null,
    estimate: typeof value.estimate === "number" && Number.isSafeInteger(value.estimate) && value.estimate >= 0 ? value.estimate : null,
    commentCount: typeof value.commentCount === "number" && Number.isFinite(value.commentCount) ? Math.max(0, Math.trunc(value.commentCount)) : 0,
  };
}
