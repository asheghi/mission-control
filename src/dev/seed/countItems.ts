import type { Database } from "bun:sqlite";

/** How many work items the board currently holds. */
export function countItems(db: Database): number {
  const row = db.query("SELECT count(*) AS n FROM items").get() as { n: number } | null;
  return row?.n ?? 0;
}
