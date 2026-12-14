import { WorkboardService } from "../app/workboard";
import type { CommandContext } from "../cli";
import { parseArgs } from "./parseArgs";
import { fail } from "./fail";
import { openInitializedDb } from "./openInitializedDb";
import { resolveActor } from "./resolveActor";
import { flag } from "./flag";
import { printJson } from "./printJson";

export function runComment(ctx: CommandContext, rest: readonly string[]): number {
  const args = parseArgs(rest, new Set());
  const id = Number(args.positionals[0]);
  const body = args.positionals.slice(1).join(" ").trim();
  if (!Number.isInteger(id) || id <= 0) fail("an item id is required: workboard comment <id> <text>");
  if (body.length === 0) fail("comment text is required");
  const db = openInitializedDb(ctx);
  try {
    const service = new WorkboardService(db);
    const actor = resolveActor(service, ctx.globalArgs);
    const result = service.addComment(actor, id, { body });
    if (flag(ctx.globalArgs, "json")) printJson(result);
    else {
      const mentioned = result.mentionedParticipants.map((participant) => `@${participant.name}`).join(", ");
      console.log(`Comment added to item #${id}${mentioned.length > 0 ? ` (mentioned: ${mentioned})` : ""}`);
    }
    return 0;
  } finally {
    db.close();
  }
}
