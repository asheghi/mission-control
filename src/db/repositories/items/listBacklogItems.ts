import type { Database } from "bun:sqlite";
import type { BacklogQuery, ItemJoinedRow, SqlValue } from "../items";
import { UNFINISHED_STATUSES } from "./UNFINISHED_STATUSES";
import { ITEM_SELECT } from "./ITEM_SELECT";
import { whereClause } from "./whereClause";
import { BACKLOG_ORDER_SQL } from "./BACKLOG_ORDER_SQL";

/**
 * Every unfinished (todo/doing/blocked) item in deterministic backlog order:
 * (parent_id, backlog_position, id). Deliberately uncapped — an item limit
 * would silently truncate a backlog larger than the page size — and unpaginated
 * so a caller always receives a complete, correctly grouped sibling set.
 */
export function listBacklogItems(db: Database, query: BacklogQuery = {}): ItemJoinedRow[] {
  const conditions = [`items.status IN (${UNFINISHED_STATUSES.map(() => "?").join(", ")})`];
  const params: SqlValue[] = [...UNFINISHED_STATUSES];

  if (query.parentId !== undefined) {
    if (query.parentId === null) conditions.push("items.parent_id IS NULL");
    else {
      conditions.push("items.parent_id = ?");
      params.push(query.parentId);
    }
  }

  return db
    .query(`${ITEM_SELECT} ${whereClause(conditions)} ${BACKLOG_ORDER_SQL}`)
    .all(...params) as ItemJoinedRow[];
}
