import { closeSync, ftruncateSync } from "node:fs";
import type { LockInfo } from "../serve-lock";
import { canonicalPath } from "./canonicalPath";
import { held } from "./held";

export function release(dataDir: string, kind: LockInfo["kind"]): void {
  const path = canonicalPath(dataDir, kind);
  const lock = held.get(path);
  if (lock === undefined) return;
  try {
    // Keep the inode, but clear diagnostic metadata on clean shutdown.
    ftruncateSync(lock.fd, 0);
  } finally {
    held.delete(path);
    closeSync(lock.fd);
  }
}
