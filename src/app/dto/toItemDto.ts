import type { ItemJoinedRow } from "../../db/repositories/items";
import type { ItemDto, LabelDto } from "./types";

export function toItemDto(row: ItemJoinedRow, labels: readonly LabelDto[]): ItemDto {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    status: row.status,
    priority: row.priority,
    type: row.work_item_type,
    assignee:
      row.assignee_id !== null && row.assignee_name !== null && row.assignee_kind !== null
        ? { id: row.assignee_id, name: row.assignee_name, kind: row.assignee_kind }
        : null,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    closedAt: row.closed_at,
    parentId: row.parent_id,
    backlogPosition: row.backlog_position,
    labels: [...labels],
    commentCount: row.comment_count,
    dueDate: row.due_date ?? null,
    estimate: row.estimate ?? null,
  };
}
