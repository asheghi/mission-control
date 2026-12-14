import type { Database } from "bun:sqlite";
import { revokeToken } from "../../db/repositories/tokens/revokeToken";

export function revokeTokenById(db: Database, tokenId: number, now: string): boolean {
  return revokeToken(db, tokenId, now);
}
