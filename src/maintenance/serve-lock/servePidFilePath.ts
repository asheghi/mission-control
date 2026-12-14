import { join } from "node:path";

export function servePidFilePath(dataDir: string): string {
  return join(dataDir, "workboard.pid");
}
