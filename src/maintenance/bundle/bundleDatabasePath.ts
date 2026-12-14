import { join } from "node:path";
import { BUNDLE_DATABASE_NAME } from "./BUNDLE_DATABASE_NAME";

/** The database snapshot inside a bundle, ready to be validated and swapped in. */
export function bundleDatabasePath(bundlePath: string): string {
  return join(bundlePath, BUNDLE_DATABASE_NAME);
}
