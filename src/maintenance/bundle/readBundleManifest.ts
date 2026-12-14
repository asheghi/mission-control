import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ValidationError } from "../../domain/errors/ValidationError";
import type { BundleManifest } from "../bundle";
import { BUNDLE_MANIFEST_NAME } from "./BUNDLE_MANIFEST_NAME";

/** Read and validate a bundle's manifest, or explain why it is unusable. */
export function readBundleManifest(bundlePath: string): BundleManifest {
  const path = join(bundlePath, BUNDLE_MANIFEST_NAME);
  if (!existsSync(path)) {
    throw new ValidationError(`${bundlePath} is not a backup bundle: no ${BUNDLE_MANIFEST_NAME}.`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    throw new ValidationError(`${path} is not valid JSON.`, { cause: error instanceof Error ? error.message : String(error) });
  }
  if (typeof parsed !== "object" || parsed === null) {
    throw new ValidationError(`${path} is not a manifest object.`);
  }
  const record = parsed as Record<string, unknown>;
  if (record["formatVersion"] !== 1) {
    throw new ValidationError(`Unsupported bundle format version ${String(record["formatVersion"])}.`);
  }
  const entries = Array.isArray(record["entries"]) ? record["entries"] : null;
  if (entries === null) throw new ValidationError(`${path} has no entries array.`);

  // Every entry is checked structurally and must be unique by attachment id.
  // A duplicate is not merely untidy: the cross-check below keeps one entry per
  // id while the restore loop processes all of them, so a second entry naming a
  // different storage key would be written to storage without ever being
  // verified against the database.
  const seen = new Set<number>();
  for (const [index, raw] of entries.entries()) {
    if (typeof raw !== "object" || raw === null) {
      throw new ValidationError(`${path}: entry ${index} is not an object.`);
    }
    const entry = raw as Record<string, unknown>;
    const id = entry["attachmentId"];
    if (typeof id !== "number" || !Number.isSafeInteger(id) || id <= 0) {
      throw new ValidationError(`${path}: entry ${index} has an invalid attachmentId.`);
    }
    if (seen.has(id)) {
      throw new ValidationError(`${path}: attachment ${id} appears more than once in the manifest.`);
    }
    seen.add(id);
    if (typeof entry["storageKey"] !== "string" || entry["storageKey"] === "") {
      throw new ValidationError(`${path}: attachment ${id} has an invalid storageKey.`);
    }
    if (typeof entry["sizeBytes"] !== "number" || !Number.isSafeInteger(entry["sizeBytes"]) || entry["sizeBytes"] < 0) {
      throw new ValidationError(`${path}: attachment ${id} has an invalid sizeBytes.`);
    }
    if (typeof entry["sha256"] !== "string" || !/^[0-9a-f]{64}$/i.test(entry["sha256"])) {
      throw new ValidationError(`${path}: attachment ${id} has an invalid sha256.`);
    }
  }
  return parsed as BundleManifest;
}
