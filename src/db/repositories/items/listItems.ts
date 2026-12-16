import type { Database } from "bun:sqlite";
import type { ItemSort } from "../../../domain/sort/types";
import type { ItemListFilter, ItemJoinedRow } from "../items";
import { BACKLOG_ORDER_SQL } from "./BACKLOG_ORDER_SQL";
import { ITEM_SELECT } from "./ITEM_SELECT";
import { itemListConditions } from "./itemListConditions";
import { sortedPage } from "./sortedPage";
import { whereClause } from "./whereClause";

const DEFAULT_SORT: ItemSort = { field: "updated", descending: true };

// Deterministic keyset pagination over (sort key, id); the default is
// recency (updated_at DESC, id DESC). `order: "backlog"` switches to
// positional sibling order and does not paginate.
export function listItems(
  db: Database,
  filter: ItemListFilter,
): { readonly items: ItemJoinedRow[]; readonly nextCursor: string | null } {
  const { conditions, params } = itemListConditions(filter);
  const usingBacklogOrder = filter.order === "backlog";
  const sort = filter.sort ?? DEFAULT_SORT;

  if (!usingBacklogOrder && filter.cursor) {
    const condition = sortedPage.cursorCondition(sort, filter.cursor);
    conditions.push(condition.sql);
    params.push(...condition.params);
  }

  const rows = db
    .query(
      `${ITEM_SELECT} ${whereClause(conditions)} ${usingBacklogOrder ? BACKLOG_ORDER_SQL : sortedPage.orderSql(sort)} LIMIT ?`,
    )
    .all(...params, filter.limit) as ItemJoinedRow[];

  let nextCursor: string | null = null;
  if (!usingBacklogOrder && rows.length === filter.limit) {
    const last = rows[rows.length - 1];
    if (last) nextCursor = sortedPage.nextCursor(db, sort, last.id);
  }
  return { items: rows, nextCursor };
}
