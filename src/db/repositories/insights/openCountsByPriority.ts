import type { Database } from "bun:sqlite";

export function openCountsByPriority(db: Database): { priority: number; count: number }[] {
  return db
    .query("SELECT priority, COUNT(*) AS count FROM items WHERE status <> 'done' GROUP BY priority ORDER BY priority")
    .all() as { priority: number; count: number }[];
}
