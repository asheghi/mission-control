import type { Database } from "bun:sqlite";
import type { BlobDeletionRow } from "../attachments";

export function listBlobDeletions(db: Database, limit = 100): BlobDeletionRow[] {
  return db
    .query("SELECT storage_key, enqueued_at, attempts, last_error FROM blob_deletions ORDER BY enqueued_at ASC, storage_key ASC LIMIT ?")
    .all(limit) as BlobDeletionRow[];
}
