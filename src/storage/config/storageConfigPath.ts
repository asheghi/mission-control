import { join } from "node:path";
import { STORAGE_CONFIG_FILENAME } from "./STORAGE_CONFIG_FILENAME";

export function storageConfigPath(dataDir: string): string {
  return join(dataDir, STORAGE_CONFIG_FILENAME);
}
