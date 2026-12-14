import type { Database } from "bun:sqlite";
import { createToken } from "../../db/repositories/tokens/createToken";
import type { TokenRow } from "../../db/repositories/tokens";
import { tokenDigest } from "../tokens/tokenDigest";
import { tokenPrefixOf } from "../tokens/tokenPrefixOf";

export function issueTokenFromSecret(
  db: Database,
  input: { readonly participantId: number; readonly name: string; readonly plaintext: string; readonly now: string },
): TokenRow {
  return createToken(db, {
    participantId: input.participantId,
    name: input.name,
    tokenPrefix: tokenPrefixOf(input.plaintext),
    secretDigest: tokenDigest(input.plaintext),
    createdAt: input.now,
  });
}
