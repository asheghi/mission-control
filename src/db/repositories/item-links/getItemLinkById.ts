import type { Database } from "bun:sqlite";
import type { ItemLinkRow } from "../item-links";
import { COLUMNS } from "./COLUMNS";

export function getItemLinkById(db: Database, id: number): ItemLinkRow | null {
  const row = db.query(`SELECT ${COLUMNS} FROM item_links WHERE id = ?`).get(id);
  return (row as ItemLinkRow | null) ?? null;
}
