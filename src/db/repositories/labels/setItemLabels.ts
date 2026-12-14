import type { Database } from "bun:sqlite";

export function setItemLabels(db: Database, itemId: number, labelIds: readonly number[]): void {
  db.query("DELETE FROM item_labels WHERE item_id = ?").run(itemId);
  const insert = db.query("INSERT OR IGNORE INTO item_labels (item_id, label_id) VALUES (?, ?)");
  for (const labelId of labelIds) {
    insert.run(itemId, labelId);
  }
}
