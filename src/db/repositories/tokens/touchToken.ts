import type { Database } from "bun:sqlite";

export function touchToken(db: Database, tokenId: number, lastUsedAt: string): void {
  db.query("UPDATE api_tokens SET last_used_at = ? WHERE id = ?").run(lastUsedAt, tokenId);
}
