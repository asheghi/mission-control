import { timingSafeEqual } from "node:crypto";

/** Constant-time digest comparison. Both inputs must be hex SHA-256 digests. */
export function digestsMatch(storedDigest: string, computedDigest: string): boolean {
  const a = Buffer.from(storedDigest, "utf8");
  const b = Buffer.from(computedDigest, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
