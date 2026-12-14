import { ftruncateSync, writeSync } from "node:fs";
import type { HeldLock } from "../serve-lock";

export function writeInfo(lock: HeldLock): void {
  // Only the flock owner writes. Readers encountering a partial write fail
  // closed if the inode is locked, rather than mistaking it for an idle board.
  ftruncateSync(lock.fd, 0);
  const bytes = Buffer.from(`${JSON.stringify(lock.info)}\n`);
  let written = 0;
  while (written < bytes.length) {
    written += writeSync(lock.fd, bytes, written, bytes.length - written, written);
  }
}
