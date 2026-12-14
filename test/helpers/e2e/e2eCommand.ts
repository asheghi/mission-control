import { existsSync } from "node:fs";
import { e2ePaths } from "./e2ePaths";

/** The argv that runs the board: the compiled binary when built, the source entrypoint otherwise. */
export function e2eCommand(args: readonly string[]): string[] {
  return existsSync(e2ePaths.binary)
    ? [e2ePaths.binary, ...args]
    : [process.execPath, e2ePaths.entry, ...args];
}
