import type { StorageConfig } from "../config";

/**
 * Persist a storage configuration, replacing any previous one.
 *
 * Written to a temp file and renamed so a crash cannot leave a truncated
 * config that every later command would refuse to parse.
 */
/**
 * Whether two configurations would look for blobs in the same place.
 *
 * Used to refuse a change that would strand every existing attachment: the rows
 * would still point at keys, but the new backend would not have the objects.
 */
export function sameBlobLocation(left: StorageConfig, right: StorageConfig): boolean {
  if (left.backend !== right.backend) return false;
  if (left.backend === "s3") {
    return left.bucket === right.bucket && (left.prefix ?? "") === (right.prefix ?? "");
  }
  return (left.directory ?? "") === (right.directory ?? "");
}
