import type { Database } from "bun:sqlite";
import type { SqlValue, ItemColumnChanges } from "../items";
import { requireWorkItemType } from "./requireWorkItemType";
import { requireBacklogPosition } from "./requireBacklogPosition";

const ITEM_COLUMNS: Readonly<Record<string, string>> = {
  title: "title",
  body: "body",
  status: "status",
  priority: "priority",
  assigneeId: "assignee_id",
  closedAt: "closed_at",
  parentId: "parent_id",
  workItemType: "work_item_type",
  backlogPosition: "backlog_position",
  dueDate: "due_date",
  estimate: "estimate",
};

/** Rejects out-of-domain values before they reach the CHECK constraints. */
function validateColumnValue(key: string, value: SqlValue): SqlValue {
  if (key === "workItemType") return requireWorkItemType(value as string);
  if (key === "backlogPosition") return requireBacklogPosition(value as number);
  return value;
}

export function updateItem(
  db: Database,
  id: number,
  changes: ItemColumnChanges,
  updatedAt: string,
): boolean {
  const setEntries = Object.entries(changes).filter(
    ([key, value]) => ITEM_COLUMNS[key] !== undefined && value !== undefined,
  );

  const setClause = [
    ...setEntries.map(([key]) => `${ITEM_COLUMNS[key]} = ?`),
    "updated_at = ?",
  ].join(", ");
  const params: SqlValue[] = [
    ...setEntries.map(([key, value]) => validateColumnValue(key, value as SqlValue)),
    updatedAt,
  ];

  // Note: sqlite3_changes() counts foreign-key action rows too (e.g. the
  // cascaded history/comment/mention deletions), so any positive count means
  // the target row was affected.
  const result = db.query(`UPDATE items SET ${setClause} WHERE id = ?`).run(...params, id);
  return result.changes > 0;
}
