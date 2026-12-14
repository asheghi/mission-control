import { realpathSync } from "node:fs";
import { join } from "node:path";
import type { LockInfo } from "../serve-lock";

export function canonicalPath(dataDir: string, kind: LockInfo["kind"]): string {
  return join(realpathSync(dataDir), kind === "serve" ? "workboard.pid" : "workboard.restore.lock");
}
