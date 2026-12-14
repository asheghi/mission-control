import { InternalError } from "../../domain/errors/InternalError";
import { ValidationError } from "../../domain/errors/ValidationError";
import type { BlobStore } from "../../storage/types";
import type { RestoreBundleOptions } from "../bundle";
import { readBundleManifest } from "./readBundleManifest";
import { verifyBundle } from "./verifyBundle";
import { bundleBlobPath } from "./bundleBlobPath";
import { assertPlainBlobFile } from "./assertPlainBlobFile";

/**
 * Copy a bundle's blobs back into a store.
 *
 * Runs before the database is swapped in: a restore that replaced the database
 * first and then failed to write the bytes would leave a board whose
 * attachments are all broken. Writing bytes first means a failure here leaves
 * the previous board untouched.
 *
 * Objects already present are left alone, so restoring over a board that still
 * has the same attachments does not rewrite them.
 */
export async function restoreBundleBlobs(options: RestoreBundleOptions): Promise<{ restored: number; skipped: number }> {
  const manifest = readBundleManifest(options.bundlePath);
  const verdict = verifyBundle(options.bundlePath);
  if (!verdict.ok) {
    throw new ValidationError(`Refusing to restore a damaged bundle: ${verdict.problems.slice(0, 3).join("; ")}`);
  }

  let restored = 0;
  let skipped = 0;
  for (const entry of manifest.entries) {
    const source = bundleBlobPath(options.bundlePath, entry.attachmentId, entry.storageKey);
    // The payload is re-checked here, not just in verifyBundle: verification and
    // restore are separate calls, and a symlink swapped in between them would
    // otherwise be followed on this path.
    assertPlainBlobFile(options.bundlePath, source);

    // An object already present is only skipped when it is byte-for-byte the
    // one the bundle carries. Skipping on mere existence would leave a corrupt
    // or unrelated object in place and hand back a database whose recorded
    // size and hash do not match storage.
    const existing = await options.blobs.stat(entry.storageKey);
    if (existing !== null && existing.size === entry.sizeBytes && (await blobMatchesDigest(options.blobs, entry.storageKey, entry.sha256))) {
      skipped += 1;
      continue;
    }

    await options.blobs.put(entry.storageKey, Bun.file(source).stream());

    // Confirm the bytes actually landed: a store that silently accepts a write
    // would otherwise leave a restored board with unreachable attachments.
    const stored = await options.blobs.stat(entry.storageKey);
    if (stored === null || stored.size !== entry.sizeBytes) {
      throw new InternalError(`Failed to restore attachment ${entry.attachmentId} into storage.`);
    }
    if (!(await blobMatchesDigest(options.blobs, entry.storageKey, entry.sha256))) {
      throw new InternalError(`Attachment ${entry.attachmentId} did not restore with the expected contents.`);
    }
    restored += 1;
  }
  return { restored, skipped };
}

/** Stream an object and compare its digest, without holding it in memory. */
async function blobMatchesDigest(blobs: BlobStore, key: string, expected: string): Promise<boolean> {
  const opened = await blobs.open(key);
  if (opened === null) return false;
  const hasher = new Bun.CryptoHasher("sha256");
  const reader = opened.body.getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      hasher.update(value);
    }
  } finally {
    reader.releaseLock();
  }
  return hasher.digest("hex") === expected;
}
