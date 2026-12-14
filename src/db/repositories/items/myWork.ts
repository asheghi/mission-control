import type { Database } from "bun:sqlite";
import { decodeDoneFlagUpdatedAtIdCursor } from "../../cursor/decodeDoneFlagUpdatedAtIdCursor";
import { encodeCursor } from "../../cursor/encodeCursor";
import type { MyWorkFilter, MyWorkRow, SqlValue } from "../items";
import { whereClause } from "./whereClause";

// Assigned OR mentioned, deduplicated by item id (single query with reason
// flags), open items first, then most recently updated. Parameter order follows
// SQL placeholder order: the two SELECT-clause flags, then WHERE, then LIMIT.
// my_work needs two extra SELECT columns (reason flags), so it uses its own
// SELECT list. Placeholder order: the two SELECT flags, then WHERE, then LIMIT.
const MY_WORK_SELECT =
  "SELECT items.*, p.name AS assignee_name, p.kind AS assignee_kind, " +
  "(SELECT COUNT(*) FROM comments c WHERE c.item_id = items.id) AS comment_count, " +
  "COALESCE(items.assignee_id = ?, 0) AS assigned, " +
  "EXISTS (SELECT 1 FROM mentions mm WHERE mm.item_id = items.id AND mm.participant_id = ?) AS mentioned " +
  "FROM items LEFT JOIN participants p ON p.id = items.assignee_id";

export function myWork(
  db: Database,
  participantId: number,
  filter: MyWorkFilter,
): { readonly items: MyWorkRow[]; readonly nextCursor: string | null } {
  const selectParams: SqlValue[] = [participantId, participantId];

  const conditions: string[] = [
    "(items.assignee_id = ? OR EXISTS (SELECT 1 FROM mentions m WHERE m.item_id = items.id AND m.participant_id = ?))",
  ];
  const whereParams: SqlValue[] = [participantId, participantId];

  if (filter.status) {
    conditions.push("items.status = ?");
    whereParams.push(filter.status);
  }
  if (filter.cursor) {
    // Cursor tuple: [doneFlag, updatedAt, id] matching the ORDER BY.
    const cursor = decodeDoneFlagUpdatedAtIdCursor(filter.cursor);
    conditions.push(
      "((items.status = 'done') > ? OR ((items.status = 'done') = ? AND " +
        "(items.updated_at < ? OR (items.updated_at = ? AND items.id < ?))))",
    );
    whereParams.push(cursor.doneFlag, cursor.doneFlag, cursor.updatedAt, cursor.updatedAt, cursor.id);
  }

  const rows = db
    .query(
      `${MY_WORK_SELECT} ${whereClause(conditions)} ORDER BY (items.status = 'done') ASC, items.updated_at DESC, items.id DESC LIMIT ?`,
    )
    .all(...selectParams, ...whereParams, filter.limit) as MyWorkRow[];

  let nextCursor: string | null = null;
  if (rows.length === filter.limit) {
    const last = rows[rows.length - 1];
    if (last) nextCursor = encodeCursor([last.status === "done" ? 1 : 0, last.updated_at, last.id]);
  }
  return { items: rows, nextCursor };
}
