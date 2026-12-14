import type { Database } from "bun:sqlite";
import type { StatusTypeCountRow } from "../insights";

export function countsByStatusAndType(db: Database): StatusTypeCountRow[] {
  return db
    .query(
      "SELECT status, work_item_type, COUNT(*) AS count, SUM(estimate) AS points FROM items GROUP BY status, work_item_type",
    )
    .all() as StatusTypeCountRow[];
}
