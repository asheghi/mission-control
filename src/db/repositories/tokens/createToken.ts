import type { Database } from "bun:sqlite";
import type { TokenRow } from "../tokens";

export function createToken(
  db: Database,
  input: {
    readonly participantId: number;
    readonly name: string;
    readonly tokenPrefix: string;
    readonly secretDigest: string;
    readonly createdAt: string;
  },
): TokenRow {
  const row = db
    .query(
      "INSERT INTO api_tokens (participant_id, name, token_prefix, secret_digest, created_at) " +
        "VALUES (?, ?, ?, ?, ?) " +
        "RETURNING id, participant_id, name, token_prefix, secret_digest, created_at, last_used_at, revoked_at",
    )
    .get(input.participantId, input.name, input.tokenPrefix, input.secretDigest, input.createdAt);
  return row as TokenRow;
}
