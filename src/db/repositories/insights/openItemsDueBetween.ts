// Read model for the Insights view: aggregate counts over the whole board.
// Pure reads — every number here is derivable from items/history at any time,
// so nothing is cached or denormalized.

import type { Database } from "bun:sqlite";
import type { ItemJoinedRow } from "../items";

const ITEM_SELECT =
  "SELECT items.*, p.name AS assignee_name, p.kind AS assignee_kind, " +
  "(SELECT COUNT(*) FROM comments c WHERE c.item_id = items.id) AS comment_count " +
  "FROM items LEFT JOIN participants p ON p.id = items.assignee_id";

/** Unfinished items due in [from, to) — pass from = "" for "everything before to". */
export function openItemsDueBetween(db: Database, from: string, to: string, limit: number): ItemJoinedRow[] {
  return db
    .query(
      `${ITEM_SELECT} WHERE items.status <> 'done' AND items.due_date IS NOT NULL ` +
        "AND items.due_date >= ? AND items.due_date < ? ORDER BY items.due_date ASC, items.priority ASC, items.id ASC LIMIT ?",
    )
    .all(from, to, limit) as ItemJoinedRow[];
}
