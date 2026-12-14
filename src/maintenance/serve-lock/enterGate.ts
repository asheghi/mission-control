import { closeSync, constants, openSync } from "node:fs";
import { tryLock } from "./tryLock";

// Serialize brief probes with acquisition, not with the lifetime of an owner.
// Otherwise discovery's temporary flock can masquerade as a real owner. This
// stable gate inode is never removed; a crash releases it just like the main lock.
export function enterGate(path: string): number {
  const fd = openSync(`${path}.gate`, constants.O_RDWR | constants.O_CREAT | constants.O_NOFOLLOW, 0o600);
  try {
    // A stopped probe must not strand every future startup in blocking FFI.
    // Keep the public synchronous API, but yield the CPU between nonblocking
    // attempts and fail closed after a bounded, monotonic deadline.
    const deadline = performance.now() + 1_000;
    while (!tryLock(fd)) {
      const remaining = deadline - performance.now();
      if (remaining <= 0) throw new Error("timed out acquiring lock coordination gate");
      Bun.sleepSync(Math.min(5, remaining));
    }
    return fd;
  } catch (error) {
    closeSync(fd);
    throw error;
  }
}
