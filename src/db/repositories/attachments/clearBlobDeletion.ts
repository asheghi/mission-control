import type { Database } from "bun:sqlite";

/** Drop a queue row once its object is actually gone. Idempotent by design. */
export function clearBlobDeletion(db: Database, storageKey: string): void {
  db.run("DELETE FROM blob_deletions WHERE storage_key = ?", [storageKey]);
}
