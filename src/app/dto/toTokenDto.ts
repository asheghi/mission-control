import type { TokenRow } from "../../db/repositories/tokens";
import type { TokenDto } from "./types";

export function toTokenDto(row: TokenRow): TokenDto {
  return {
    id: row.id,
    participantId: row.participant_id,
    name: row.name,
    tokenPrefix: row.token_prefix,
    createdAt: row.created_at,
    lastUsedAt: row.last_used_at,
    revokedAt: row.revoked_at,
  };
}
