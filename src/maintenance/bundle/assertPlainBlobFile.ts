import { lstatSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { ValidationError } from "../../domain/errors/ValidationError";
import { BUNDLE_BLOB_DIRECTORY } from "./BUNDLE_BLOB_DIRECTORY";

/**
 * Refuse a bundle whose blob payload is not a plain, contained regular file.
 *
 * `existsSync` and `statSync` follow symlinks, so a bundle that replaced a blob
 * with a link to `/etc/shadow` would be read, hashed against an attacker-supplied
 * manifest, and copied into storage — turning "restore this backup" into
 * "publish any file this process can read". Every component of the path is
 * checked, because a symlinked *directory* reaches the same place.
 */
export function assertPlainBlobFile(bundlePath: string, target: string): void {
  const root = resolve(bundlePath, BUNDLE_BLOB_DIRECTORY);
  const resolved = resolve(target);
  if (resolved !== root && !resolved.startsWith(root + sep)) {
    throw new ValidationError(`Bundle blob escapes the bundle directory: ${target}`);
  }
  // Walk the path from the bundle root down, refusing a link at any level.
  let current = root;
  for (const segment of relative(root, resolved).split(sep)) {
    current = join(current, segment);
    let info;
    try {
      info = lstatSync(current);
    } catch {
      throw new ValidationError(`Bundle blob is missing: ${target}`);
    }
    if (info.isSymbolicLink()) {
      throw new ValidationError(`Bundle blob is a symbolic link, which is not allowed: ${target}`);
    }
  }
  if (!lstatSync(resolved).isFile()) {
    throw new ValidationError(`Bundle blob is not a regular file: ${target}`);
  }
}
