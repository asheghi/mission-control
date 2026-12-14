import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { InternalError } from "../../domain/errors/InternalError";
import { ValidationError } from "../../domain/errors/ValidationError";
import { allocateBlobKey } from "../bundle-key";
import type { CreateBundleOptions, BundleResult, BundleManifestEntry, BundleManifest } from "../bundle";
import { BUNDLE_BLOB_DIRECTORY } from "./BUNDLE_BLOB_DIRECTORY";
import { BUNDLE_DATABASE_NAME } from "./BUNDLE_DATABASE_NAME";
import { readSnapshotAttachments } from "./readSnapshotAttachments";
import { BUNDLE_MANIFEST_NAME } from "./BUNDLE_MANIFEST_NAME";

/**
 * Write a complete backup bundle.
 *
 * Order matters: the database snapshot is taken first, and the manifest is then
 * derived FROM THAT SNAPSHOT rather than from the live database. Reading the
 * live database here instead would describe rows the snapshot may not contain —
 * a bundle whose manifest and database disagree, which still verifies clean and
 * restores into a board with attachments pointing at nothing.
 *
 * Each referenced object is then copied and checked against the snapshot's own
 * recorded size and hash. If anything is missing or mismatched, the whole bundle
 * is removed: a partial backup that restores into a board with broken
 * attachments is a trap.
 */
export async function createBundle(options: CreateBundleOptions): Promise<BundleResult> {
  const { db, blobs, outputPath } = options;
  if (existsSync(outputPath)) {
    throw new ValidationError(`Backup target already exists: ${outputPath}`);
  }
  const blobRoot = join(outputPath, BUNDLE_BLOB_DIRECTORY);
  mkdirSync(blobRoot, { recursive: true });

  try {
    // 1. A consistent snapshot of the database.
    const snapshotPath = join(outputPath, BUNDLE_DATABASE_NAME);
    db.run("VACUUM INTO ?", [snapshotPath]);

    // 2. Every committed attachment in that snapshot, with its bytes. The rows
    //    come from the snapshot, so the manifest and the bundled database are
    //    the same moment in the board's life by construction.
    const rows = readSnapshotAttachments(snapshotPath);
    const entries: BundleManifestEntry[] = [];
    let totalBytes = 0;
    for (const row of rows) {
      const key = row.storage_key;
      const opened = await blobs.open(key);
      if (opened === null) {
        throw new InternalError(`Attachment ${row.id} is missing from storage; refusing to write an incomplete backup.`);
      }
      const hasher = new Bun.CryptoHasher("sha256");
      let size = 0;
      const target = join(blobRoot, allocateBlobKey(row.id, key));
      mkdirSync(join(target, ".."), { recursive: true });
      const sink = Bun.file(target).writer();
      const reader = opened.body.getReader();
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          hasher.update(value);
          size += value.byteLength;
          sink.write(value);
        }
      } finally {
        reader.releaseLock();
        await sink.end();
      }

      const digest = hasher.digest("hex");
      // The snapshot is authoritative for what a restore will expect, so a
      // disagreement between it and storage is corruption worth refusing.
      if (row.size_bytes !== null && row.size_bytes !== size) {
        throw new InternalError(
          `Attachment ${row.id} is ${size} bytes in storage but ${row.size_bytes} in the database.`,
        );
      }
      if (row.sha256 !== null && row.sha256 !== digest) {
        throw new InternalError(`Attachment ${row.id} does not match its recorded hash.`);
      }
      entries.push({
        attachmentId: row.id,
        storageKey: key,
        filename: row.filename,
        mediaType: row.media_type,
        sizeBytes: size,
        sha256: digest,
      });
      totalBytes += size;
    }

    // 3. The manifest, written last so a bundle without one is obviously partial.
    const manifest: BundleManifest = {
      formatVersion: 1,
      createdAt: options.now.toISOString(),
      attachmentCount: entries.length,
      totalBytes,
      entries,
    };
    writeFileSync(join(outputPath, BUNDLE_MANIFEST_NAME), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
    return { path: outputPath, attachmentCount: entries.length, totalBytes };
  } catch (error) {
    // Never leave a salvageable-looking bundle behind after a failure.
    rmSync(outputPath, { recursive: true, force: true });
    throw error;
  }
}
