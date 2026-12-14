import type { Database } from "bun:sqlite";
import { createToken } from "../../db/repositories/tokens/createToken";
import { generateTokenSecret } from "../tokens/generateTokenSecret";
import type { IssuedToken } from "../service";

export function issueToken(
  db: Database,
  input: { readonly participantId: number; readonly name: string; readonly now: string },
): IssuedToken {
  const secret = generateTokenSecret();
  const token = createToken(db, {
    participantId: input.participantId,
    name: input.name,
    tokenPrefix: secret.prefix,
    secretDigest: secret.digest,
    createdAt: input.now,
  });
  return { token, plaintext: secret.plaintext };
}
