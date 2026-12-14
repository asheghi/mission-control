import { existsSync, readFileSync } from "node:fs";
import { InternalError } from "../../domain/errors/InternalError";
import type { StorageConfig } from "../config";
import { storageConfigPath } from "./storageConfigPath";
import { validateStorageConfig } from "./validateStorageConfig";

/**
 * Read a board's storage configuration.
 *
 * Absent means "not configured yet", which resolves to the filesystem default
 * rather than to no storage at all: a board created before this feature existed
 * must still be able to accept its first attachment.
 */
export function readStorageConfig(dataDir: string): StorageConfig | null {
  const path = storageConfigPath(dataDir);
  if (!existsSync(path)) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    throw new InternalError(`The storage configuration at ${path} is not valid JSON.`, { cause: error });
  }
  return validateStorageConfig(parsed, path);
}
