import type { Database } from "bun:sqlite";

export function countBlobDeletions(db: Database): number {
  const row = db.query("SELECT COUNT(*) AS n FROM blob_deletions").get() as { n: number };
  return row.n;
}
