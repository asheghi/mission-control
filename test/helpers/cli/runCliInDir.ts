import { runCli } from "./runCli";
import type { RunResult } from "./runCli";

/** Run the CLI against one data directory. */
export function runCliInDir(dataDir: string, args: readonly string[]): Promise<RunResult> {
  return runCli(["--data", dataDir, ...args]);
}
