import { ValidationError } from "../../domain/errors/ValidationError";
import type { StorageConfig } from "../config";
import { BLOB_BACKENDS } from "./BLOB_BACKENDS";
import { defaultBlobDirectory } from "./defaultBlobDirectory";
import { validateStorageConfig } from "./validateStorageConfig";

/**
 * Merge `init` flags into a configuration.
 *
 * Only the flags that were given are applied, so re-running `init` with one flag
 * does not silently discard the rest of an existing configuration.
 */
export function configFromFlags(
  dataDir: string,
  flags: { readonly backend?: string; readonly directory?: string; readonly bucket?: string; readonly endpoint?: string; readonly region?: string; readonly prefix?: string },
  existing: StorageConfig | null,
): StorageConfig {
  // Naming a filesystem directory selects the filesystem backend. Without this,
  // `init --blob-dir media` on an S3-configured board would record the directory
  // and leave the backend as s3, so the board would keep talking to a bucket
  // while the operator believed they had moved it to disk. An explicit
  // `--blob-backend` still wins.
  const implied = flags.backend === undefined && flags.directory !== undefined ? "fs" : undefined;
  const backend = (flags.backend ?? implied ?? existing?.backend ?? "fs");
  if (backend !== "fs" && backend !== "s3") {
    throw new ValidationError(`Unknown storage backend ${backend}. Use one of ${BLOB_BACKENDS.join(", ")}.`);
  }
  const merged: Record<string, unknown> = {
    ...(existing ?? {}),
    backend,
    ...(flags.directory !== undefined ? { directory: flags.directory } : {}),
    ...(flags.bucket !== undefined ? { bucket: flags.bucket } : {}),
    ...(flags.endpoint !== undefined ? { endpoint: flags.endpoint } : {}),
    ...(flags.region !== undefined ? { region: flags.region } : {}),
    ...(flags.prefix !== undefined ? { prefix: flags.prefix } : {}),
  };
  if (backend === "fs" && merged["directory"] === undefined) {
    merged["directory"] = defaultBlobDirectory(dataDir);
  }
  if (backend === "fs") {
    delete merged["bucket"];
    delete merged["endpoint"];
    delete merged["region"];
    delete merged["prefix"];
  }
  return validateStorageConfig(merged, "storage configuration");
}
