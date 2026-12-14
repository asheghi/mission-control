import type { Database } from "bun:sqlite";
import type { ItemJoinedRow } from "../items";
import { ITEM_SELECT } from "./ITEM_SELECT";

export function getItemJoined(db: Database, id: number): ItemJoinedRow | null {
  const row = db.query(`${ITEM_SELECT} WHERE items.id = ?`).get(id);
  return (row as ItemJoinedRow | null) ?? null;
}
