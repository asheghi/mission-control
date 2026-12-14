import type { Database } from "bun:sqlite";

/**
 * Record a failed attempt. The row stays queued: a delete that did not happen
 * must not be forgotten, and `attempts` is what lets `doctor` show a stuck one.
 */
export function recordBlobDeletionFailure(db: Database, storageKey: string, message: string): void {
  db.run(
    "UPDATE blob_deletions SET attempts = attempts + 1, last_error = ? WHERE storage_key = ?",
    [message.slice(0, 500), storageKey],
  );
}
