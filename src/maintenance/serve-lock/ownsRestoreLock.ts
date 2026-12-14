import { held } from "./held";
import { canonicalPath } from "./canonicalPath";

/** Ownership comes from our held descriptor, never from diagnostic JSON. */
export function ownsRestoreLock(dataDir: string): boolean {
  return held.has(canonicalPath(dataDir, "restore"));
}
