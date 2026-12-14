import type { Database } from "bun:sqlite";
import type { ItemLinkRow } from "../item-links";
import { requireId } from "./requireId";
import { COLUMNS } from "./COLUMNS";

export function listItemLinks(db: Database, itemId: number): ItemLinkRow[] {
  requireId(itemId, "itemId");
  return db
    .query(
      `SELECT ${COLUMNS} FROM item_links ` +
        "WHERE source_item_id = ? OR target_item_id = ? ORDER BY kind, id",
    )
    .all(itemId, itemId) as ItemLinkRow[];
}
