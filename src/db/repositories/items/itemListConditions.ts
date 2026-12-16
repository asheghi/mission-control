import type { ItemListFilter, SqlValue } from "../items";
import { requireBacklogPosition } from "./requireBacklogPosition";

function inList(column: string, values: readonly SqlValue[] | undefined, conditions: string[], params: SqlValue[]): void {
  if (values === undefined || values.length === 0) return;
  conditions.push(`${column} IN (${values.map(() => "?").join(", ")})`);
  params.push(...values);
}

function bound(sql: string, value: SqlValue | undefined, conditions: string[], params: SqlValue[]): void {
  if (value === undefined) return;
  conditions.push(sql);
  params.push(value);
}

/** The WHERE conditions (and their parameters) for an item list filter, cursor excluded. */
export function itemListConditions(filter: ItemListFilter): { conditions: string[]; params: SqlValue[] } {
  const conditions: string[] = [];
  const params: SqlValue[] = [];

  inList("items.status", filter.statusIn, conditions, params);
  inList("items.work_item_type", filter.typeIn, conditions, params);
  inList("items.priority", filter.priorityIn, conditions, params);
  if (filter.unassigned) conditions.push("items.assignee_id IS NULL");
  else bound("items.assignee_id = ?", filter.assigneeId, conditions, params);
  bound("EXISTS (SELECT 1 FROM item_labels il WHERE il.item_id = items.id AND il.label_id = ?)", filter.labelId, conditions, params);
  if (filter.q !== undefined && filter.q.length > 0) {
    const pattern = `%${filter.q.replace(/[\\%_]/g, "\\$&")}%`;
    // "#42" or "42" also finds item 42 itself, so a pasted reference works.
    const idMatch = /^#?(\d{1,15})$/.exec(filter.q.trim());
    conditions.push(`(items.title LIKE ? ESCAPE '\\' OR items.body LIKE ? ESCAPE '\\'${idMatch !== null ? " OR items.id = ?" : ""})`);
    params.push(pattern, pattern);
    if (idMatch?.[1] !== undefined) params.push(Number(idMatch[1]));
  }
  bound("items.due_date IS NOT NULL AND items.due_date < ? AND items.status <> 'done'", filter.dueBefore, conditions, params);
  bound("items.due_date >= ?", filter.dueFrom, conditions, params);
  bound("items.due_date <= ?", filter.dueTo, conditions, params);
  if (filter.hasDueDate !== undefined) conditions.push(filter.hasDueDate ? "items.due_date IS NOT NULL" : "items.due_date IS NULL");
  bound("items.created_at >= ?", filter.createdAfter, conditions, params);
  bound("items.created_at < ?", filter.createdBefore, conditions, params);
  bound("items.updated_at >= ?", filter.updatedAfter, conditions, params);
  bound("items.updated_at < ?", filter.updatedBefore, conditions, params);
  if (filter.parentId === null) conditions.push("items.parent_id IS NULL");
  else bound("items.parent_id = ?", filter.parentId, conditions, params);
  if (filter.minBacklogPosition !== undefined) bound("items.backlog_position >= ?", requireBacklogPosition(filter.minBacklogPosition), conditions, params);
  if (filter.maxBacklogPosition !== undefined) bound("items.backlog_position <= ?", requireBacklogPosition(filter.maxBacklogPosition), conditions, params);
  return { conditions, params };
}
