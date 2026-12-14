import type { Database } from "bun:sqlite";
import type { TokenRow } from "../tokens";

export function findTokenByDigest(db: Database, secretDigest: string): TokenRow | null {
  const row = db
    .query(
      "SELECT id, participant_id, name, token_prefix, secret_digest, created_at, last_used_at, revoked_at " +
        "FROM api_tokens WHERE secret_digest = ?",
    )
    .get(secretDigest);
  return (row as TokenRow | null) ?? null;
}
