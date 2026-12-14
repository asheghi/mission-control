import type { Database } from "bun:sqlite";
import type { Priority, WorkItemType, WorkStatus } from "../../../domain/types";
import { requireBacklogPosition } from "./requireBacklogPosition";
import { FIRST_BACKLOG_POSITION } from "./FIRST_BACKLOG_POSITION";
import type { ItemRow } from "../items";
import { requireWorkItemType } from "./requireWorkItemType";
import { ITEM_COLUMNS_SQL } from "./ITEM_COLUMNS_SQL";

/** Appends to the end of the sibling list. */
function nextBacklogPosition(db: Database, parentId: number | null): number {
  const row = db
    .query(
      "SELECT COALESCE(MAX(backlog_position), -1) + 1 AS next_position FROM items " +
        (parentId === null ? "WHERE parent_id IS NULL" : "WHERE parent_id = ?"),
    )
    .get(...(parentId === null ? [] : [parentId])) as { next_position: number } | null;
  return requireBacklogPosition(row?.next_position ?? FIRST_BACKLOG_POSITION);
}

export function createItem(
  db: Database,
  input: {
    readonly title: string;
    readonly body: string;
    readonly status: WorkStatus;
    readonly priority: Priority;
    readonly assigneeId: number | null;
    readonly createdBy: number;
    readonly createdAt: string;
    readonly updatedAt: string;
    readonly closedAt: string | null;
    readonly parentId: number | null;
    readonly workItemType: WorkItemType;
    /** Defaults to the end of the sibling list. */
    readonly backlogPosition?: number;
    readonly dueDate?: string | null;
    readonly estimate?: number | null;
  },
): ItemRow {
  const workItemType = requireWorkItemType(input.workItemType);
  const backlogPosition =
    input.backlogPosition === undefined
      ? nextBacklogPosition(db, input.parentId)
      : requireBacklogPosition(input.backlogPosition);
  const row = db
    .query(
      "INSERT INTO items (title, body, status, priority, assignee_id, created_by, created_at, updated_at, closed_at, parent_id, work_item_type, backlog_position, due_date, estimate) " +
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) " +
        `RETURNING ${ITEM_COLUMNS_SQL}`,
    )
    .get(
      input.title,
      input.body,
      input.status,
      input.priority,
      input.assigneeId,
      input.createdBy,
      input.createdAt,
      input.updatedAt,
      input.closedAt,
      input.parentId,
      workItemType,
      backlogPosition,
      input.dueDate ?? null,
      input.estimate ?? null,
    );
  return row as ItemRow;
}
