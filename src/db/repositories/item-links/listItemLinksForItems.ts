import type { Database } from "bun:sqlite";
import type { ItemLinkRow } from "../item-links";
import { requireId } from "./requireId";
import { COLUMNS } from "./COLUMNS";

export function listItemLinksForItems(db: Database, itemIds: readonly number[]): Map<number, ItemLinkRow[]> {
  const unique = [...new Set(itemIds)];
  const result = new Map<number, ItemLinkRow[]>();
  if (unique.length === 0) return result;
  for (const id of unique) {
    requireId(id, "itemId");
    result.set(id, []);
  }
  const placeholders = unique.map(() => "?").join(", ");
  const rows = db
    .query(
      `SELECT ${COLUMNS} FROM item_links WHERE source_item_id IN (${placeholders}) ` +
        `OR target_item_id IN (${placeholders}) ORDER BY kind, id`,
    )
    .all(...unique, ...unique) as ItemLinkRow[];
  for (const row of rows) {
    result.get(row.source_item_id)?.push(row);
    if (row.target_item_id !== row.source_item_id) result.get(row.target_item_id)?.push(row);
  }
  return result;
}
