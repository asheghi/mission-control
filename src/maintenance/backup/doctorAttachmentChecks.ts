import { initializeDatabase } from "../../db/database/initializeDatabase";
import { listAllCommittedAttachments } from "../../db/repositories/attachments/listAllCommittedAttachments";
import { listBlobDeletions } from "../../db/repositories/attachments/listBlobDeletions";
import { listPendingAttachments } from "../../db/repositories/attachments/listPendingAttachments";
import { listQueuedStorageKeys } from "../../db/repositories/attachments/listQueuedStorageKeys";
import type { BlobStore } from "../../storage/types";
import type { CheckResult } from "../backup";

/**
 * Attachment-specific checks, kept separate from the database ones so a board
 * with no storage configured still reports healthy instead of failing on a
 * feature it does not use.
 *
 * Nothing here deletes anything: `doctor` reports, and repair stays an explicit
 * separate action, so a scan can never race an upload that is in flight.
 */
export async function doctorAttachmentChecks(dataDir: string, store: BlobStore): Promise<CheckResult[]> {
  const checks: CheckResult[] = [];
  const record = (name: string, ok: boolean, detail: string): void => {
    checks.push({ name, ok, detail });
  };

  // 1. The backend is reachable. A list is the cheapest read that proves it.
  const present = new Set<string>();
  try {
    for await (const key of store.listKeys()) present.add(key);
    record("attachment storage", true, `reachable, ${present.size} object(s) stored`);
  } catch (error) {
    record("attachment storage", false, `${dataDir}: ${error instanceof Error ? error.message : String(error)}`);
    return checks;
  }

  let db: ReturnType<typeof initializeDatabase> | null = null;
  try {
    db = initializeDatabase(dataDir);
    const attachments = listAllCommittedAttachments(db);
    const pending = listPendingAttachments(db);
    const queued = listQueuedStorageKeys(db);

    // 2. Every committed row has its bytes, and they are the right size.
    let missing = 0;
    let sizeMismatch = 0;
    let referencedBytes = 0;
    for (const row of attachments) {
      const info = await store.stat(row.storage_key);
      if (info === null) {
        missing += 1;
        continue;
      }
      if (row.size_bytes !== null && info.size !== row.size_bytes) sizeMismatch += 1;
      referencedBytes += info.size;
    }
    record(
      "attachment integrity",
      missing === 0 && sizeMismatch === 0,
      `${attachments.length} attachment(s), ${missing} missing blob(s), ${sizeMismatch} size mismatch(es)`,
    );

    // 3. Objects nobody references: space a delete failed to reclaim.
    const referenced = new Set(attachments.map((row) => row.storage_key));
    let orphans = 0;
    for (const key of present) {
      if (!referenced.has(key)) orphans += 1;
    }
    record("orphaned objects", orphans === 0, `${orphans} object(s) not referenced by any attachment`);

    // 4. Interrupted uploads, which are invisible to every read path.
    record("pending uploads", pending.length === 0, `${pending.length} unfinished upload(s)`);

    // 5. Queued deletions, including ones that keep failing.
    const stuck = listBlobDeletions(db, 10_000).filter((entry) => entry.attempts >= 3);
    record(
      "queued blob deletions",
      stuck.length === 0,
      `${queued.length} queued, ${stuck.length} failing repeatedly`,
    );

    record("attachment bytes", true, `${referencedBytes} byte(s) referenced by committed attachments`);
  } catch (error) {
    record("attachment metadata", false, `open failed: ${error instanceof Error ? error.message : String(error)}`);
  } finally {
    db?.close();
  }
  return checks;
}
