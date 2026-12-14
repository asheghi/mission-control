import { createHash } from "node:crypto";

export function tokenDigest(secret: string): string {
  return createHash("sha256").update(secret, "utf8").digest("hex");
}
