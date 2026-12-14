import type { Database } from "bun:sqlite";
import type { LabelRow } from "../labels";

export function listLabelsForItem(db: Database, itemId: number): LabelRow[] {
  const rows = db
    .query(
      "SELECT l.id, l.name, l.color, l.created_at FROM item_labels il " +
        "JOIN labels l ON l.id = il.label_id WHERE il.item_id = ? ORDER BY l.name",
    )
    .all(itemId);
  return rows as LabelRow[];
}
