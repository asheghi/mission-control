import type { Database } from "bun:sqlite";

export function countRows(db: Database, sql: string, ...params: (string | number)[]): number {
  const row = db.query<{ n: number }, (string | number)[]>(sql).get(...params);
  return row?.n ?? 0;
}
