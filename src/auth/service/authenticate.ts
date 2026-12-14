import type { Database } from "bun:sqlite";
import { AuthenticationError } from "../../domain/errors/AuthenticationError";
import { getParticipantById } from "../../db/repositories/participants/getParticipantById";
import { findTokensByPrefix } from "../../db/repositories/tokens/findTokensByPrefix";
import { touchToken } from "../../db/repositories/tokens/touchToken";
import type { TokenRow } from "../../db/repositories/tokens";
import { TOKEN_SECRET_LENGTH } from "../tokens/TOKEN_SECRET_LENGTH";
import { TOKEN_SECRET_PREFIX } from "../tokens/TOKEN_SECRET_PREFIX";
import { digestsMatch } from "../tokens/digestsMatch";
import { tokenDigest } from "../tokens/tokenDigest";
import { tokenPrefixOf } from "../tokens/tokenPrefixOf";
import type { AuthenticatedActor } from "../service";
import { TOKEN_TOUCH_INTERVAL_MS } from "./TOKEN_TOUCH_INTERVAL_MS";

export function authenticate(
  db: Database,
  credential: string | null | undefined,
  now: string,
): AuthenticatedActor {
  if (typeof credential !== "string") throw new AuthenticationError();
  if (credential.length !== TOKEN_SECRET_LENGTH) throw new AuthenticationError();
  if (!credential.startsWith(TOKEN_SECRET_PREFIX)) throw new AuthenticationError();

  const digest = tokenDigest(credential);
  let matched: TokenRow | null = null;
  for (const candidate of findTokensByPrefix(db, tokenPrefixOf(credential))) {
    if (digestsMatch(candidate.secret_digest, digest)) {
      matched = candidate;
      break;
    }
  }
  if (matched === null || matched.revoked_at !== null) throw new AuthenticationError();

  const participant = getParticipantById(db, matched.participant_id);
  if (participant === null) throw new AuthenticationError();

  // Throttle last_used_at writes: touching on every request turns all reads
  // into WAL writes (single-writer contention). One refresh per interval is
  // plenty for "when was this token last used".
  const nowMs = Date.parse(now);
  const lastUsedMs = matched.last_used_at === null ? Number.NaN : Date.parse(matched.last_used_at);
  if (Number.isNaN(nowMs) || Number.isNaN(lastUsedMs) || nowMs - lastUsedMs >= TOKEN_TOUCH_INTERVAL_MS) {
    touchToken(db, matched.id, now);
  }
  return { participantId: participant.id, name: participant.name, kind: participant.kind, tokenId: matched.id };
}
