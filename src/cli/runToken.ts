import { systemClock } from "../domain/types/systemClock";
import { WorkboardService } from "../app/workboard";
import { issueToken } from "../auth/service/issueToken";
import type { CommandContext } from "../cli";
import { parseArgs } from "./parseArgs";
import { value } from "./value";
import { fail } from "./fail";
import { openInitializedDb } from "./openInitializedDb";
import { flag } from "./flag";
import { printJson } from "./printJson";
import { resolveActor } from "./resolveActor";

export function runToken(ctx: CommandContext, rest: readonly string[]): number {
  const args = parseArgs(rest, new Set(["for", "participant", "name", "id"]));
  const subcommand = args.positionals[0];

  if (subcommand === "revoke") {
    const idRaw = value(args, "id");
    if (idRaw === undefined) fail("--id <token id> is required");
    const id = Number(idRaw);
    if (!Number.isInteger(id) || id <= 0) fail(`invalid token id: ${idRaw}`);
    const db = openInitializedDb(ctx);
    try {
      db.run("UPDATE api_tokens SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL", [systemClock.now(), id]);
      const changed = (db.query("SELECT changes() AS n").get() as { n: number }).n;
      if (changed === 0) fail(`no active token with id ${id}`);
      if (flag(ctx.globalArgs, "json")) printJson({ revoked: id });
      else console.log(`Revoked token #${id}`);
      return 0;
    } finally {
      db.close();
    }
  }

  // `token create --participant NAME --name LABEL`; `token --for NAME` is the
  // Task 11 spelling and keeps working.
  const participantName = value(args, "participant") ?? value(args, "for");
  if (participantName === undefined) fail("--participant <name> is required (or --for <name>)");
  const db = openInitializedDb(ctx);
  try {
    const service = new WorkboardService(db);
    const actor = resolveActor(service, ctx.globalArgs);
    const lowered = participantName.toLowerCase();
    const target = service.listParticipants(actor).find((participant) => participant.name.toLowerCase() === lowered);
    if (target === undefined) fail(`no participant named '${participantName}'`);
    const label = value(args, "name") ?? "cli-issued";
    const issued = issueToken(db, {
      participantId: target.id,
      name: label,
      now: systemClock.now(),
    });
    if (flag(ctx.globalArgs, "json")) {
      printJson({ token: issued.plaintext, participant: target.name, tokenName: label, createdAt: issued.token.created_at });
    } else {
      console.error("Store this token now; it is not shown again.");
      console.log(issued.plaintext);
    }
    return 0;
  } finally {
    db.close();
  }
}
