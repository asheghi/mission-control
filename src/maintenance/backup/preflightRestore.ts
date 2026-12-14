import { existsSync, statSync } from "node:fs";
import { databaseFilePath } from "../../db/database/databaseFilePath";
import { findRestoreHolder } from "../serve-lock/findRestoreHolder";
import { findRunningServePid } from "../serve-lock/findRunningServePid";
import { ownsRestoreLock } from "../serve-lock/ownsRestoreLock";
import { validateBackupFile } from "./validateBackupFile";

/**
 * Every reason a restore would be refused, checked without changing anything.
 *
 * Split out from the restore itself so a caller that has other work to do first
 * — writing a bundle's attachment bytes into storage — can establish that the
 * restore will actually be allowed before doing any of it. Otherwise a restore
 * that is ultimately rejected has already modified storage as a side effect.
 */
export function preflightRestore(dataDir: string, backupPath: string, options: { force?: boolean } = {}): void {
  const validation = validateBackupFile(backupPath);
  if (!validation.ok) throw new Error(`refusing to restore: ${validation.reason}`);

  const target = databaseFilePath(dataDir);
  if (existsSync(target) && statSync(target).size > 0 && options.force !== true) {
    throw new Error(`target database already exists at ${target}; pass --force to overwrite`);
  }
  // A live serve holds the database open: overwriting the file under it leaves
  // the server writing to the unlinked WAL and corrupting the restored image.
  // --force means "overwrite an existing database", never "corrupt a live one".
  const runningServe = findRunningServePid(dataDir);
  if (runningServe !== null) {
    throw new Error(
      `refusing to restore: a workboard serve lock (${runningServe > 0 ? `pid ${runningServe}` : "owner unavailable"}) holds ${dataDir} open — stop it first; never delete an active lock file`,
    );
  }
  const restoring = findRestoreHolder(dataDir);
  if (restoring !== null && !ownsRestoreLock(dataDir)) {
    throw new Error(`refusing to restore: another restore (pid ${restoring}) holds ${dataDir}`);
  }
}
