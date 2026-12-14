import { closeSync, constants, openSync } from "node:fs";
import type { LockInfo } from "../serve-lock";
import { canonicalPath } from "./canonicalPath";
import { held } from "./held";
import { enterGate } from "./enterGate";
import { tryLock } from "./tryLock";
import { readInfo } from "./readInfo";
import { PID_LOCK_ERROR } from "./PID_LOCK_ERROR";
import { legacyHolder } from "./legacyHolder";

export function discover(dataDir: string, kind: LockInfo["kind"]): number | null {
  let gate: number | undefined;
  let fd: number | undefined;
  try {
    const path = canonicalPath(dataDir, kind);
    const ours = held.get(path);
    if (ours !== undefined) return ours.info.pid;
    gate = enterGate(path);
    fd = openSync(path, constants.O_RDWR | constants.O_NOFOLLOW);
    if (!tryLock(fd)) return readInfo(path)?.pid ?? PID_LOCK_ERROR;
    // An unlocked JSON file is stale, even if its PID has been reused.
    return legacyHolder(path);
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "ENOENT" ? null : PID_LOCK_ERROR;
  } finally {
    if (fd !== undefined) closeSync(fd);
    if (gate !== undefined) closeSync(gate);
  }
}
