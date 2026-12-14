import type { Database } from "bun:sqlite";
import { clearBlobDeletion } from "../../db/repositories/attachments/clearBlobDeletion";
import type { BlobStore } from "../../storage/types";

/**
 * Delete an object that a failed upload may have written, and retire its
 * durable deletion record only if the bytes are confirmed gone.
 *
 * The distinction matters: `clearBlobDeletion` on an object that still exists
 * erases the only record of it, so nothing would ever retry and the bytes would
 * leak permanently. Leaving the row is harmless — the next drain finds the
 * object already absent and clears it then.
 */
export async function discardBlob(blobs: BlobStore, db: Database, storageKey: string): Promise<void> {
  try {
    await blobs.delete(storageKey);
    clearBlobDeletion(db, storageKey);
  } catch {
    // Deliberately not cleared: the queue row is the retry.
  }
}
