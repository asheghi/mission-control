import { join } from "node:path";

// --- Backup -------------------------------------------------------------------

export function defaultBackupPath(dataDir: string, now: Date): string {
  const stamp = now.toISOString().replace(/[:.]/g, "-");
  return join(dataDir, "backups", `workboard-${stamp}.db`);
}
