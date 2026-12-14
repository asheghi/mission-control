import { existsSync } from "node:fs";
import { e2ePaths } from "./e2ePaths";

/** True (after saying so) when `bun run build` has not produced the binary under test. */
export function skipWithoutBinary(): boolean {
  if (existsSync(e2ePaths.binary)) return false;
  console.warn("SKIP: dist/workboard not built; run `bun run build` first");
  return true;
}
