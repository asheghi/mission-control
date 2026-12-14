import type { Database } from "bun:sqlite";
import type { LabelRow } from "../labels";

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
