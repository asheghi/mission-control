import type { Database } from "bun:sqlite";
import type { LabelRow } from "../labels";

/** Batch label lookup for list/board views. */
export function labelsForItems(db: Database, itemIds: readonly number[]): Map<number, LabelRow[]> {
  const map = new Map<number, LabelRow[]>();
  if (itemIds.length === 0) return map;
  const placeholders = itemIds.map(() => "?").join(", ");
  const rows = db
    .query(
      `SELECT il.item_id AS item_id, l.id, l.name, l.color, l.created_at
       FROM item_labels il JOIN labels l ON l.id = il.label_id
       WHERE il.item_id IN (${placeholders}) ORDER BY l.name`,
    )
    .all(...itemIds) as Array<{ item_id: number } & LabelRow>;
  for (const row of rows) {
    const existing = map.get(row.item_id) ?? [];
    existing.push({ id: row.id, name: row.name, color: row.color, created_at: row.created_at });
    map.set(row.item_id, existing);
  }
  return map;
}
