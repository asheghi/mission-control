import { release } from "./release";

export function releaseServePid(dataDir: string, pid: number): void {
  if (pid === process.pid) release(dataDir, "serve");
}
