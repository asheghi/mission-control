import { closeSync, constants, openSync, realpathSync } from "node:fs";
import type { LockInfo, HeldLock } from "../serve-lock";
import { canonicalPath } from "./canonicalPath";
import { held } from "./held";
import { enterGate } from "./enterGate";
import { tryLock } from "./tryLock";
import { readInfo } from "./readInfo";
import { PID_LOCK_ERROR } from "./PID_LOCK_ERROR";
import { legacyHolder } from "./legacyHolder";
import { writeInfo } from "./writeInfo";

export function claim(dataDir: string, kind: LockInfo["kind"], endpoint?: { hostname: string; port: number }): number | null {
  let gate: number | undefined;
  let fd: number | undefined;
  try {
    const path = canonicalPath(dataDir, kind);
    const existing = held.get(path);
    if (existing !== undefined) return existing.info.pid;
    gate = enterGate(path);
    fd = openSync(path, constants.O_RDWR | constants.O_CREAT | constants.O_NOFOLLOW, 0o600);
    if (!tryLock(fd)) return readInfo(path)?.pid ?? PID_LOCK_ERROR;
    const legacy = legacyHolder(path);
    if (legacy !== null) return legacy;
    const lock: HeldLock = {
      fd,
      info: { version: 1, kind, pid: process.pid, dataDir: realpathSync(dataDir), startedAt: Date.now(), ...endpoint },
    };
    writeInfo(lock);
    held.set(path, lock);
    fd = undefined; // Ownership transferred to held; close only on release.
    return null;
  } catch {
    return PID_LOCK_ERROR;
  } finally {
    if (fd !== undefined) closeSync(fd);
    if (gate !== undefined) closeSync(gate);
  }
}
