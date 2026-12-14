import type { Database } from "bun:sqlite";

/** The keys still owed a deletion, for reconciliation against the backend. */
export function listQueuedStorageKeys(db: Database): string[] {
  return (db.query("SELECT storage_key FROM blob_deletions").all() as Array<{ storage_key: string }>).map(
    (row) => row.storage_key,
  );
}
