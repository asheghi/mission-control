import { discover } from "./discover";

export function findRunningServePid(dataDir: string): number | null {
  return discover(dataDir, "serve");
}
