import type { Database } from "bun:sqlite";
import { LOCAL_ACTOR_BOOTSTRAP } from "../app/LOCAL_ACTOR_BOOTSTRAP";
import type { WorkboardService } from "../app/workboard";
import { issueToken } from "../auth/service/issueToken";
import { systemClock } from "../domain/types/systemClock";
import type { ParsedArgs } from "../cli";
import { flag } from "./flag";
import { value } from "./value";

/**
 * The token embedded in the printed web link, and the id of the session
 * credential serve minted for it (null when none was minted).
 *
 * With no --token/--hide-token, serve mints its own session credential for the
 * default human participant (admin, else the first human, else the first
 * participant) so the link opens a signed-in web UI with no extra commands. It
 * is revoked when this serve exits, so nothing lingers.
 */
export function resolveSessionToken(
  db: Database,
  service: WorkboardService,
  args: ParsedArgs,
): { tokenForLink: string | undefined; sessionTokenId: number | null } {
  let sessionTokenId: number | null = null;
  let tokenForLink = value(args, "token") ?? process.env.WORKBOARD_TOKEN;
  if (!flag(args, "hide-token") && (tokenForLink === undefined || tokenForLink === "")) {
    const participants = service.listParticipants(LOCAL_ACTOR_BOOTSTRAP);
    const lowered = "admin";
    const target =
      participants.find((participant) => participant.name.toLowerCase() === lowered && participant.kind === "human") ??
      participants.find((participant) => participant.kind === "human") ??
      participants[0];
    if (target !== undefined) {
      const issued = issueToken(db, { participantId: target.id, name: "serve-session", now: systemClock.now() });
      tokenForLink = issued.plaintext;
      sessionTokenId = issued.token.id;
    }
  }
  return { tokenForLink, sessionTokenId };
}
