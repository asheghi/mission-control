import type { Database } from "bun:sqlite";
import type { ItemRow } from "../items";
import { ITEM_COLUMNS_SQL } from "./ITEM_COLUMNS_SQL";

export function getItemById(db: Database, id: number): ItemRow | null {
  const row = db.query(`SELECT ${ITEM_COLUMNS_SQL} FROM items WHERE id = ?`).get(id);
  return (row as ItemRow | null) ?? null;
}
