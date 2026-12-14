import { PID_LOCK_ERROR } from "./PID_LOCK_ERROR";
import { claim } from "./claim";

/** null = acquired, positive PID = occupied, -1 = unavailable/unknown owner. */
export function claimServePid(dataDir: string, pid: number, endpoint?: { hostname: string; port: number }): number | null {
  // The OS lock belongs to this process, not an arbitrary PID supplied by callers.
  if (pid !== process.pid) return PID_LOCK_ERROR;
  return claim(dataDir, "serve", endpoint);
}
