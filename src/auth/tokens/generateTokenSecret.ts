import { randomBytes } from "node:crypto";
import type { GeneratedSecret } from "../tokens";
import { TOKEN_SECRET_PREFIX } from "./TOKEN_SECRET_PREFIX";
import { tokenPrefixOf } from "./tokenPrefixOf";
import { tokenDigest } from "./tokenDigest";

const RANDOM_BYTES = 32;

export function generateTokenSecret(): GeneratedSecret {
  const plaintext = TOKEN_SECRET_PREFIX + randomBytes(RANDOM_BYTES).toString("base64url");
  return { plaintext, prefix: tokenPrefixOf(plaintext), digest: tokenDigest(plaintext) };
}
