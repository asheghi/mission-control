import type { StorageConfig } from "../config";
import { readStorageConfig } from "./readStorageConfig";
import { defaultBlobDirectory } from "./defaultBlobDirectory";

/**
 * The configuration a board is effectively using, applying the default when no
 * file exists. Distinct from `readStorageConfig`, which reports only what was
 * explicitly written and returns null for a board on the default.
 */
export function effectiveStorageConfig(dataDir: string): StorageConfig {
  return readStorageConfig(dataDir) ?? { backend: "fs", directory: defaultBlobDirectory(dataDir) };
}
