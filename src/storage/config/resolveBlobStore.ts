import { isAbsolute, resolve } from "node:path";
import { FilesystemBlobStore } from "../fs/FilesystemBlobStore";
import { S3BlobStore } from "../s3";
import type { ResolveBlobStoreOptions, ResolvedBlobStore } from "../config";
import { validateStorageConfig } from "./validateStorageConfig";
import { readStorageConfig } from "./readStorageConfig";
import { defaultBlobDirectory } from "./defaultBlobDirectory";

/**
 * Build the blob store a command should use.
 *
 * The filesystem directory is resolved against the *data directory*, never
 * against the working directory or the executable's location: the production
 * board runs from a compiled binary under systemd, where a relative path would
 * put blobs somewhere nobody looks.
 */
export function resolveBlobStore(options: ResolveBlobStoreOptions): ResolvedBlobStore {
  // An explicitly passed config is validated too: `readStorageConfig` checks
  // what it parses from disk, and a caller-supplied one must not be a way to
  // bypass those checks.
  const config =
    options.config !== undefined
      ? validateStorageConfig(options.config)
      : readStorageConfig(options.dataDir) ?? { backend: "fs" as const };
  if (config.backend === "s3") {
    return {
      store: new S3BlobStore({
        bucket: config.bucket as string,
        ...(config.endpoint !== undefined ? { endpoint: config.endpoint } : {}),
        ...(config.region !== undefined ? { region: config.region } : {}),
        ...(config.prefix !== undefined ? { prefix: config.prefix } : {}),
      }),
      config,
    };
  }
  const directory = config.directory ?? defaultBlobDirectory(options.dataDir);
  return {
    store: new FilesystemBlobStore({
      directory: isAbsolute(directory) ? directory : resolve(options.dataDir, directory),
    }),
    config: { backend: "fs", directory },
  };
}
