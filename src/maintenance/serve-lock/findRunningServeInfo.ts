import type { LockInfo } from "../serve-lock";
import { findRunningServePid } from "./findRunningServePid";
import { PID_LOCK_ERROR } from "./PID_LOCK_ERROR";
import { readInfo } from "./readInfo";
import { servePidFilePath } from "./servePidFilePath";

/** Metadata is returned only when a live lock still matches its recorded PID. */
export function findRunningServeInfo(dataDir: string): LockInfo | null {
  const pid = findRunningServePid(dataDir);
  if (pid === null || pid === PID_LOCK_ERROR) return null;
  const info = readInfo(servePidFilePath(dataDir));
  return info?.kind === "serve" && info.pid === pid ? info : null;
}
