import { release } from "./release";

export function releaseRestoreLock(dataDir: string): void {
  release(dataDir, "restore");
}
