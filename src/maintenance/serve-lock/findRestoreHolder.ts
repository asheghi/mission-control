import { discover } from "./discover";

export function findRestoreHolder(dataDir: string): number | null {
  return discover(dataDir, "restore");
}
