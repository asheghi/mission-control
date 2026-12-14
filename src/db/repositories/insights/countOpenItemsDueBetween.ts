import type { Database } from "bun:sqlite";

export function countOpenItemsDueBetween(db: Database, from: string, to: string): number {
  const row = db
    .query(
      "SELECT COUNT(*) AS count FROM items WHERE status <> 'done' AND due_date IS NOT NULL AND due_date >= ? AND due_date < ?",
    )
    .get(from, to) as { count: number } | null;
  return row?.count ?? 0;
}
