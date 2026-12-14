import { join } from "node:path";
import { allocateBlobKey } from "../bundle-key";
import { BUNDLE_BLOB_DIRECTORY } from "./BUNDLE_BLOB_DIRECTORY";

/** The bundle-relative path for an attachment's blob. Mirrors the writer. */
export function relativeBlobPath(attachmentId: number, storageKey: string): string {
  return join(BUNDLE_BLOB_DIRECTORY, allocateBlobKey(attachmentId, storageKey));
}
