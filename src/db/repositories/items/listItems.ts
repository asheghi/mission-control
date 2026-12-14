import type { Database } from "bun:sqlite";
import { decodeUpdatedAtIdCursor } from "../../cursor/decodeUpdatedAtIdCursor";
import { encodeCursor } from "../../cursor/encodeCursor";
import type { ItemListFilter, ItemJoinedRow, SqlValue } from "../items";
import { requireBacklogPosition } from "./requireBacklogPosition";
import { ITEM_SELECT } from "./ITEM_SELECT";
import { whereClause } from "./whereClause";
import { BACKLOG_ORDER_SQL } from "./BACKLOG_ORDER_SQL";

const RECENT_ORDER_SQL = "ORDER BY items.updated_at DESC, items.id DESC";

// Deterministic pagination: (updated_at DESC, id DESC) with an encoded
// [updatedAt, id] cursor. `order: "backlog"` switches to positional sibling
// order and does not paginate.
export function listItems(
  db: Database,
  filter: ItemListFilter,
): { readonly items: ItemJoinedRow[]; readonly nextCursor: string | null } {
  const conditions: string[] = [];
  const params: SqlValue[] = [];

  if (filter.statusIn && filter.statusIn.length > 0) {
    conditions.push(`items.status IN (${filter.statusIn.map(() => "?").join(", ")})`);
    params.push(...filter.statusIn);
  }
  if (filter.typeIn && filter.typeIn.length > 0) {
    conditions.push(`items.work_item_type IN (${filter.typeIn.map(() => "?").join(", ")})`);
    params.push(...filter.typeIn);
  }
  if (filter.unassigned) {
    conditions.push("items.assignee_id IS NULL");
  } else if (filter.assigneeId !== undefined) {
    conditions.push("items.assignee_id = ?");
    params.push(filter.assigneeId);
  }
  if (filter.labelId !== undefined) {
    conditions.push(
      "EXISTS (SELECT 1 FROM item_labels il WHERE il.item_id = items.id AND il.label_id = ?)",
    );
    params.push(filter.labelId);
  }
  if (filter.q !== undefined && filter.q.length > 0) {
    const pattern = `%${filter.q.replace(/[\\%_]/g, "\\$&")}%`;
    conditions.push("(items.title LIKE ? ESCAPE '\\' OR items.body LIKE ? ESCAPE '\\')");
    params.push(pattern, pattern);
  }
  if (filter.dueBefore !== undefined) {
    conditions.push("items.due_date IS NOT NULL AND items.due_date < ? AND items.status <> 'done'");
    params.push(filter.dueBefore);
  }
  if (filter.parentId !== undefined) {
    if (filter.parentId === null) conditions.push("items.parent_id IS NULL");
    else {
      conditions.push("items.parent_id = ?");
      params.push(filter.parentId);
    }
  }
  if (filter.minBacklogPosition !== undefined) {
    conditions.push("items.backlog_position >= ?");
    params.push(requireBacklogPosition(filter.minBacklogPosition));
  }
  if (filter.maxBacklogPosition !== undefined) {
    conditions.push("items.backlog_position <= ?");
    params.push(requireBacklogPosition(filter.maxBacklogPosition));
  }
  if (filter.cursor) {
    const cursor = decodeUpdatedAtIdCursor(filter.cursor);
    conditions.push("(items.updated_at < ? OR (items.updated_at = ? AND items.id < ?))");
    params.push(cursor.updatedAt, cursor.updatedAt, cursor.id);
  }

  const usingBacklogOrder = filter.order === "backlog";
  const rows = db
    .query(
      `${ITEM_SELECT} ${whereClause(conditions)} ${usingBacklogOrder ? BACKLOG_ORDER_SQL : RECENT_ORDER_SQL} LIMIT ?`,
    )
    .all(...params, filter.limit) as ItemJoinedRow[];

  let nextCursor: string | null = null;
  if (!usingBacklogOrder && rows.length === filter.limit) {
    const last = rows[rows.length - 1];
    if (last) nextCursor = encodeCursor([last.updated_at, last.id]);
  }
  return { items: rows, nextCursor };
}
