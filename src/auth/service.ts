// Authentication service: the only component that turns a presented credential
// into an Actor. Transports hand over the credential; they never choose the
// actor. Every failure mode (missing, malformed, unknown, revoked) throws the
// identical AuthenticationError so nothing about a token's state leaks.

import type { Actor } from "../domain/types";
import type { TokenRow } from "../db/repositories/tokens";

export interface AuthenticatedActor extends Actor {
  readonly tokenId: number;
}

export interface IssuedToken {
  readonly token: TokenRow;
  // The plaintext secret, shown exactly once at creation.
  readonly plaintext: string;
}
