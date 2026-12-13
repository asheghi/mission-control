// Read model for the Insights view: aggregate counts over the whole board.
// Pure reads — every number here is derivable from items/history at any time,
// so nothing is cached or denormalized.
import type { Database } from "bun:sqlite";
import type { ItemJoinedRow } from "./items";
import type { LabelRow } from "./labels";

const ITEM_SELECT =
  "SELECT items.*, p.name AS assignee_name, p.kind AS assignee_kind, " +
  "(SELECT COUNT(*) FROM comments c WHERE c.item_id = items.id) AS comment_count " +
  "FROM items LEFT JOIN participants p ON p.id = items.assignee_id";

export interface StatusTypeCountRow {
  readonly status: string;
  readonly work_item_type: string;
  readonly count: number;
  readonly points: number | null;
}

export function countsByStatusAndType(db: Database): StatusTypeCountRow[] {
  return db
    .query(
      "SELECT status, work_item_type, COUNT(*) AS count, SUM(estimate) AS points FROM items GROUP BY status, work_item_type",
    )
    .all() as StatusTypeCountRow[];
}

export function openCountsByPriority(db: Database): { priority: number; count: number }[] {
  return db
    .query("SELECT priority, COUNT(*) AS count FROM items WHERE status <> 'done' GROUP BY priority ORDER BY priority")
    .all() as { priority: number; count: number }[];
}

export interface AssigneeLoadRow {
  readonly assignee_id: number | null;
  readonly name: string | null;
  readonly kind: "human" | "agent" | null;
  readonly todo: number;
  readonly doing: number;
  readonly blocked: number;
  readonly points: number | null;
}

/** Unfinished work per assignee; the unassigned bucket has a null id. */
export function openLoadByAssignee(db: Database): AssigneeLoadRow[] {
  return db
    .query(
      "SELECT items.assignee_id, p.name, p.kind, " +
        "SUM(items.status = 'todo') AS todo, SUM(items.status = 'doing') AS doing, " +
        "SUM(items.status = 'blocked') AS blocked, SUM(items.estimate) AS points " +
        "FROM items LEFT JOIN participants p ON p.id = items.assignee_id " +
        "WHERE items.status <> 'done' GROUP BY items.assignee_id ORDER BY (items.assignee_id IS NULL), p.name COLLATE NOCASE",
    )
    .all() as AssigneeLoadRow[];
}

export function openCountsByLabel(db: Database): (LabelRow & { count: number })[] {
  return db
    .query(
      "SELECT l.id, l.name, l.color, l.created_at, COUNT(items.id) AS count FROM labels l " +
        "LEFT JOIN item_labels il ON il.label_id = l.id " +
        "LEFT JOIN items ON items.id = il.item_id AND items.status <> 'done' " +
        "GROUP BY l.id ORDER BY count DESC, l.name COLLATE NOCASE",
    )
    .all() as (LabelRow & { count: number })[];
}

/** Unfinished items due in [from, to) — pass from = "" for "everything before to". */
export function openItemsDueBetween(db: Database, from: string, to: string, limit: number): ItemJoinedRow[] {
  return db
    .query(
      `${ITEM_SELECT} WHERE items.status <> 'done' AND items.due_date IS NOT NULL ` +
        "AND items.due_date >= ? AND items.due_date < ? ORDER BY items.due_date ASC, items.priority ASC, items.id ASC LIMIT ?",
    )
    .all(from, to, limit) as ItemJoinedRow[];
}

export function countOpenItemsDueBetween(db: Database, from: string, to: string): number {
  const row = db
    .query(
      "SELECT COUNT(*) AS count FROM items WHERE status <> 'done' AND due_date IS NOT NULL AND due_date >= ? AND due_date < ?",
    )
    .get(from, to) as { count: number } | null;
  return row?.count ?? 0;
}

/** Created and closed instants since a lower bound, for weekly throughput. */
export function lifecycleTimestampsSince(db: Database, since: string): { created: string[]; closed: string[] } {
  const created = db.query("SELECT created_at AS at FROM items WHERE created_at >= ?").all(since) as { at: string }[];
  const closed = db
    .query("SELECT closed_at AS at FROM items WHERE closed_at IS NOT NULL AND closed_at >= ?")
    .all(since) as { at: string }[];
  return { created: created.map((row) => row.at), closed: closed.map((row) => row.at) };
}

export interface ActivityRow {
  readonly id: number;
  readonly item_id: number;
  readonly item_title: string;
  readonly actor_id: number;
  readonly actor_name: string;
  readonly field: string;
  readonly old_value: string | null;
  readonly new_value: string | null;
  readonly created_at: string;
}

/** The newest history rows across the board. */
export function recentActivity(db: Database, limit: number): ActivityRow[] {
  return db
    .query(
      "SELECT h.id, h.item_id, i.title AS item_title, h.actor_id, p.name AS actor_name, h.field, " +
        "h.old_value, h.new_value, h.created_at FROM history h " +
        "JOIN items i ON i.id = h.item_id JOIN participants p ON p.id = h.actor_id " +
        "WHERE h.field <> 'backlogPosition' ORDER BY h.created_at DESC, h.id DESC LIMIT ?",
    )
    .all(limit) as ActivityRow[];
}
