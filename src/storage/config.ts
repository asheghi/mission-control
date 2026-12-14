import type { BlobStore } from "./types";
import type { BLOB_BACKENDS } from "./config/BLOB_BACKENDS";

export type BlobBackend = (typeof BLOB_BACKENDS)[number];

export interface StorageConfig {
  readonly backend: BlobBackend;
  /** Filesystem backend: absolute, or relative to the data directory. */
  readonly directory?: string;
  /** S3 backend: bucket name. */
  readonly bucket?: string;
  /** S3 backend: custom endpoint, for MinIO and S3-compatible services. */
  readonly endpoint?: string;
  /** S3 backend: region, e.g. `us-east-1`. */
  readonly region?: string;
  /** S3 backend: key prefix inside the bucket. */
  readonly prefix?: string;
}

export interface ResolveBlobStoreOptions {
  readonly dataDir: string;
  /** An explicit configuration, overriding whatever is on disk. */
  readonly config?: StorageConfig;
}

export interface ResolvedBlobStore {
  readonly store: BlobStore;
  /** What was actually chosen, after defaults are applied. */
  readonly config: StorageConfig;
}
