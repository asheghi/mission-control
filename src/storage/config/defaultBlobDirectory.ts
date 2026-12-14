import { join } from "node:path";

/** Default object directory: beside the database, never beside the process. */
export function defaultBlobDirectory(dataDir: string): string {
  return join(dataDir, "blobs");
}
