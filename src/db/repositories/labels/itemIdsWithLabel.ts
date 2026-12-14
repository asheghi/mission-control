import type { Database } from "bun:sqlite";

/** Item ids currently carrying a label, read before a delete so events can fan out. */
export function itemIdsWithLabel(db: Database, labelId: number): number[] {
  return (db.query("SELECT item_id FROM item_labels WHERE label_id = ?").all(labelId) as { item_id: number }[]).map(
    (row) => row.item_id,
  );
}
