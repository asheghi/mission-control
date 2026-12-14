/** Deterministic backlog order: parent scope first, then position, then id. */
export const BACKLOG_ORDER_SQL = "ORDER BY items.parent_id ASC, items.backlog_position ASC, items.id ASC";
