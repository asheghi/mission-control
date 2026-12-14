import type { Database } from "bun:sqlite";
import type { BlobStore } from "../storage/types";

export interface BundleManifestEntry {
  readonly attachmentId: number;
  readonly storageKey: string;
  readonly filename: string;
  readonly mediaType: string;
  readonly sizeBytes: number;
  readonly sha256: string;
}

export interface BundleManifest {
  /** Bundle format version, so a future change can be detected rather than misread. */
  readonly formatVersion: 1;
  readonly createdAt: string;
  readonly attachmentCount: number;
  readonly totalBytes: number;
  readonly entries: readonly BundleManifestEntry[];
}

export interface CreateBundleOptions {
  readonly dataDir: string;
  readonly db: Database;
  readonly blobs: BlobStore;
  readonly outputPath: string;
  readonly now: Date;
}

export interface BundleResult {
  readonly path: string;
  readonly attachmentCount: number;
  readonly totalBytes: number;
}

// --- Restore ------------------------------------------------------------------

export interface RestoreBundleOptions {
  readonly bundlePath: string;
  /** The store the restored bytes are written back into. */
  readonly blobs: BlobStore;
}
