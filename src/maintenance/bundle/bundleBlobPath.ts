import { resolve } from "node:path";
import { relativeBlobPath } from "./relativeBlobPath";

/** Absolute path of a bundle's blob, for a restore to read. */
export function bundleBlobPath(bundlePath: string, attachmentId: number, storageKey: string): string {
  return resolve(bundlePath, relativeBlobPath(attachmentId, storageKey));
}
