import type { Database } from "bun:sqlite";
import type { TokenRow } from "../tokens";

/** Prefix lookup (indexed, non-secret) narrows candidates for timing-safe comparison. */
export function findTokensByPrefix(db: Database, tokenPrefix: string): TokenRow[] {
  const rows = db
    .query(
      "SELECT id, participant_id, name, token_prefix, secret_digest, created_at, last_used_at, revoked_at " +
        "FROM api_tokens WHERE token_prefix = ?",
    )
    .all(tokenPrefix);
  return rows as TokenRow[];
}
