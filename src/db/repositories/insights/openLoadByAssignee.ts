import type { Database } from "bun:sqlite";
import type { AssigneeLoadRow } from "../insights";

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
