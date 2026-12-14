import { existsSync } from "node:fs";
import { Database as SqliteDatabase } from "bun:sqlite";
import { ValidationError } from "../../domain/errors/ValidationError";
import { listAllCommittedAttachments } from "../../db/repositories/attachments/listAllCommittedAttachments";
import type { AttachmentRow } from "../../db/repositories/attachments";

/**
 * Read the committed attachments recorded in a bundle's database snapshot.
 *
 * Opened read-only so a verification pass can never mutate the artifact it is
 * inspecting, and so the rows described are provably the rows that snapshot
 * holds rather than whatever the live board has since become.
 */
export function readSnapshotAttachments(snapshotPath: string): AttachmentRow[] {
  if (!existsSync(snapshotPath)) {
    throw new ValidationError(`No database snapshot at ${snapshotPath}.`);
  }
  const snapshot = new SqliteDatabase(snapshotPath, { readonly: true });
  try {
    return listAllCommittedAttachments(snapshot);
  } finally {
    snapshot.close();
  }
}
