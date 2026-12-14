import type { Database } from "bun:sqlite";

export function revokeToken(db: Database, tokenId: number, revokedAt: string): boolean {
  const result = db
    .query("UPDATE api_tokens SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL")
    .run(revokedAt, tokenId);
  return result.changes === 1;
}
