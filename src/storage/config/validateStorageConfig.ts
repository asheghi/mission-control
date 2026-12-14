import { ValidationError } from "../../domain/errors/ValidationError";
import type { StorageConfig } from "../config";
import { BLOB_BACKENDS } from "./BLOB_BACKENDS";

export function validateStorageConfig(input: unknown, source = "storage configuration"): StorageConfig {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new ValidationError(`${source} must be a JSON object.`);
  }
  const record = input as Record<string, unknown>;
  const backend = record["backend"];
  if (backend !== "fs" && backend !== "s3") {
    throw new ValidationError(`${source}: backend must be one of ${BLOB_BACKENDS.join(", ")}.`);
  }
  const config: Record<string, unknown> = { backend };
  for (const field of ["directory", "bucket", "endpoint", "region", "prefix"] as const) {
    const value = record[field];
    if (value === undefined) continue;
    if (typeof value !== "string" || value.trim() === "") {
      throw new ValidationError(`${source}: ${field} must be a non-empty string when present.`);
    }
    config[field] = value;
  }
  if (backend === "s3" && config["bucket"] === undefined) {
    throw new ValidationError(`${source}: the s3 backend requires a bucket.`);
  }
  return config as unknown as StorageConfig;
}
