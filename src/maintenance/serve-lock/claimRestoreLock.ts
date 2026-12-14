import { claim } from "./claim";

export function claimRestoreLock(dataDir: string): number | null {
  return claim(dataDir, "restore");
}
