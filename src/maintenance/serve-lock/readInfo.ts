import { readFileSync } from "node:fs";
import type { LockInfo } from "../serve-lock";

export function readInfo(path: string): LockInfo | null {
  try {
    const value = JSON.parse(readFileSync(path, "utf8")) as Partial<LockInfo> | null;
    if (value === null || value.version !== 1 || (value.kind !== "serve" && value.kind !== "restore") ||
      !Number.isInteger(value.pid) || (value.pid ?? 0) <= 0 || typeof value.dataDir !== "string" ||
      typeof value.startedAt !== "number") return null;
    return value as LockInfo;
  } catch {
    return null;
  }
}
