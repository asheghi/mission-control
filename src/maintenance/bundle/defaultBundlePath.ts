import { join } from "node:path";

/** Default location for a backup bundle: beside the database, stamped by time. */
export function defaultBundlePath(dataDir: string, now: Date): string {
  const stamp = now.toISOString().replace(/[:.]/g, "-");
  return join(dataDir, "backups", `workboard-${stamp}.wbb`);
}
