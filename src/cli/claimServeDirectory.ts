import { mkdirSync, realpathSync } from "node:fs";
import { claimServePid } from "../maintenance/serve-lock/claimServePid";
import { findRestoreHolder } from "../maintenance/serve-lock/findRestoreHolder";
import { PID_LOCK_ERROR } from "../maintenance/serve-lock/PID_LOCK_ERROR";
import { releaseServePid } from "../maintenance/serve-lock/releaseServePid";
import { fail } from "./fail";

/**
 * Create, pin, and lock the data directory for serving; returns the canonical
 * directory every later step must use.
 *
 * A restore replaces the database and the attachment bytes. Starting a server
 * into that window would read a half-swapped board, so it is refused while a
 * restore holds the directory. The check is repeated after claiming the serve
 * PID: without that handshake a restore could acquire its lock between the
 * first check and our claim, and both operations would proceed.
 */
export function claimServeDirectory(requestedDir: string, host: string, port: number): string {
  mkdirSync(requestedDir, { recursive: true });
  // Pin this command to the directory we lock, even if its symlink alias is
  // retargeted while asynchronous serving/restoring work is in progress.
  const dataDir = realpathSync(requestedDir);
  const restoring = findRestoreHolder(dataDir);
  if (restoring !== null) {
    fail(`a restore (pid ${restoring}) is replacing ${dataDir}; wait for it to finish before serving`);
  }

  const otherServe = claimServePid(dataDir, process.pid, { hostname: host, port });
  if (otherServe !== null) {
    if (otherServe === PID_LOCK_ERROR) fail(`cannot lock ${dataDir} for serving`);
    fail(`another serve (pid ${otherServe}) is already using ${dataDir}`);
  }
  const racedRestore = findRestoreHolder(dataDir);
  if (racedRestore !== null) {
    releaseServePid(dataDir, process.pid);
    fail(`a restore (pid ${racedRestore}) is replacing ${dataDir}; wait for it to finish before serving`);
  }
  return dataDir;
}
