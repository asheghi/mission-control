import { join } from "node:path";

export function restoreLockPath(dataDir: string): string {
  return join(dataDir, "workboard.restore.lock");
}
