import { mkdirSync, rmSync, copyFileSync } from "node:fs";
import { databaseFilePath } from "../../db/database/databaseFilePath";
import { initializeDatabase } from "../../db/database/initializeDatabase";
import { preflightRestore } from "./preflightRestore";

export function restoreDatabase(dataDir: string, backupPath: string, options: { force?: boolean } = {}): void {
  // The checks are the same ones a caller may already have run; running them
  // again here keeps this function safe to call on its own.
  preflightRestore(dataDir, backupPath, options);

  const target = databaseFilePath(dataDir);
  mkdirSync(dataDir, { recursive: true });
  // Stale WAL/SHM files from the previous database would corrupt the restored
  // file on open; remove them before swapping in the backup.
  rmSync(`${target}-wal`, { force: true });
  rmSync(`${target}-shm`, { force: true });
  copyFileSync(backupPath, target);

  // Open through the normal init path: proves the restore and re-runs any
  // pending migrations the backup may predate.
  const db = initializeDatabase(dataDir);
  db.close();
}
