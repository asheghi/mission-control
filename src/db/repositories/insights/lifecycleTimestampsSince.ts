import type { Database } from "bun:sqlite";

/** Created and closed instants since a lower bound, for weekly throughput. */
export function lifecycleTimestampsSince(db: Database, since: string): { created: string[]; closed: string[] } {
  const created = db.query("SELECT created_at AS at FROM items WHERE created_at >= ?").all(since) as { at: string }[];
  const closed = db
    .query("SELECT closed_at AS at FROM items WHERE closed_at IS NOT NULL AND closed_at >= ?")
    .all(since) as { at: string }[];
  return { created: created.map((row) => row.at), closed: closed.map((row) => row.at) };
}
