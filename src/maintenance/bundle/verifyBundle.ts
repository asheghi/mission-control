import { existsSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import type { BundleManifest } from "../bundle";
import { readBundleManifest } from "./readBundleManifest";
import { BUNDLE_DATABASE_NAME } from "./BUNDLE_DATABASE_NAME";
import { relativeBlobPath } from "./relativeBlobPath";
import { assertPlainBlobFile } from "./assertPlainBlobFile";
import { hashFile } from "./hashFile";
import { readSnapshotAttachments } from "./readSnapshotAttachments";
import { BUNDLE_BLOB_DIRECTORY } from "./BUNDLE_BLOB_DIRECTORY";
import { relPosix } from "./relPosix";
import { walkFiles } from "./walkFiles";

/**
 * Verify a bundle's blob payload without restoring it.
 *
 * Every object the manifest names must be present with the recorded size and
 * hash. Used by `restore` to refuse a damaged bundle before touching a board,
 * and available on its own so a backup can be checked while it is still cheap
 * to make another one.
 */
export function verifyBundle(bundlePath: string): { readonly ok: boolean; readonly problems: readonly string[] } {
  const problems: string[] = [];
  let manifest: BundleManifest;
  try {
    manifest = readBundleManifest(bundlePath);
  } catch (error) {
    return { ok: false, problems: [error instanceof Error ? error.message : String(error)] };
  }
  const snapshotPath = join(bundlePath, BUNDLE_DATABASE_NAME);
  if (!existsSync(snapshotPath)) {
    problems.push(`missing ${BUNDLE_DATABASE_NAME}`);
  }

  for (const entry of manifest.entries) {
    const target = join(bundlePath, relativeBlobPath(entry.attachmentId, entry.storageKey));
    // A symlinked payload is refused outright. Following one would read whatever
    // it points at, hash it, and copy it into storage — an operator restoring a
    // supplied bundle would be publishing files this process can read.
    try {
      assertPlainBlobFile(bundlePath, target);
    } catch (error) {
      // Name the attachment the payload belongs to: "missing blob" alone leaves
      // an operator hunting through a bundle directory to find which one.
      const reason = error instanceof Error ? error.message : String(error);
      problems.push(reason.includes("is missing") ? `attachment ${entry.attachmentId}: missing blob` : reason);
      continue;
    }
    const info = statSync(target);
    if (info.size !== entry.sizeBytes) {
      problems.push(`attachment ${entry.attachmentId}: ${info.size} bytes, expected ${entry.sizeBytes}`);
      continue;
    }
    // Streamed, not `readFileSync`: an accepted video may be 250 MiB, and
    // verification must not need that much memory to confirm a hash.
    const digest = hashFile(target);
    if (digest !== entry.sha256) {
      problems.push(`attachment ${entry.attachmentId}: hash mismatch`);
    }
  }

  // The manifest and the bundled database must describe the same attachments.
  // Verifying blobs alone would pass a bundle whose database still lists an
  // attachment whose bytes were dropped from the manifest.
  if (existsSync(snapshotPath)) {
    try {
      const rows = readSnapshotAttachments(snapshotPath);
      const described = new Map(manifest.entries.map((entry) => [entry.attachmentId, entry]));
      for (const row of rows) {
        const entry = described.get(row.id);
        if (entry === undefined) {
          problems.push(`attachment ${row.id}: in the database but absent from the manifest`);
          continue;
        }
        if (entry.storageKey !== row.storage_key) {
          problems.push(`attachment ${row.id}: manifest names a different storage key than the database`);
        }
        // The database is what a restore writes into the board, so the manifest
        // must agree with IT, not merely with the payload. Checking the payload
        // alone passes a bundle whose manifest and database were altered
        // together: the restored row would then record a size and hash that the
        // stored bytes do not have, which every later integrity check reports as
        // corruption with no way to tell which side is wrong.
        if (row.size_bytes !== null && entry.sizeBytes !== row.size_bytes) {
          problems.push(
            `attachment ${row.id}: manifest says ${entry.sizeBytes} bytes, the database records ${row.size_bytes}`,
          );
        }
        if (row.sha256 !== null && entry.sha256.toLowerCase() !== row.sha256.toLowerCase()) {
          problems.push(`attachment ${row.id}: manifest hash disagrees with the database`);
        }
      }
      const rowIds = new Set(rows.map((row) => row.id));
      for (const entry of manifest.entries) {
        if (!rowIds.has(entry.attachmentId)) {
          problems.push(`attachment ${entry.attachmentId}: in the manifest but not in the database`);
        }
      }
    } catch (error) {
      problems.push(`cannot read the bundled database: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  // Objects present but unlisted mean the bundle was assembled wrongly; they
  // are reported rather than ignored, because a restore would drop them.
  const blobRoot = join(bundlePath, BUNDLE_BLOB_DIRECTORY);
  if (existsSync(blobRoot)) {
    // Compare full paths relative to the blob root, not bare basenames: two
    // entries could otherwise share a leaf name and let an extra nested file
    // pass as listed.
    const listed = new Set(
      manifest.entries.map((entry) => relPosix(relative(blobRoot, resolve(bundlePath, relativeBlobPath(entry.attachmentId, entry.storageKey))))),
    );
    for (const found of walkFiles(blobRoot)) {
      const relativePath = relPosix(relative(blobRoot, found));
      if (!listed.has(relativePath)) problems.push(`unlisted blob in bundle: ${relativePath}`);
    }
  }
  return { ok: problems.length === 0, problems };
}
