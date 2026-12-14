import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { InternalError } from "../../domain/errors/InternalError";
import type { StorageConfig } from "../config";
import { storageConfigPath } from "./storageConfigPath";

export function writeStorageConfig(dataDir: string, config: StorageConfig): void {
  const path = storageConfigPath(dataDir);
  const temp = `${path}.tmp-${crypto.randomUUID()}`;
  try {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(temp, `${JSON.stringify(config, null, 2)}\n`, "utf8");
    renameSync(temp, path);
  } catch (error) {
    throw new InternalError(`Failed to write the storage configuration at ${path}.`, { cause: error });
  }
}
