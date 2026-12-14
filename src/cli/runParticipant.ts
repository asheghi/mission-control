import { WorkboardError } from "../domain/errors/WorkboardError";
import { WorkboardService } from "../app/workboard";
import type { CommandContext } from "../cli";
import { parseArgs } from "./parseArgs";
import { openInitializedDb } from "./openInitializedDb";
import { resolveActor } from "./resolveActor";
import { value } from "./value";
import { fail } from "./fail";
import { flag } from "./flag";
import { printJson } from "./printJson";

export function runParticipant(ctx: CommandContext, rest: readonly string[]): number {
  const args = parseArgs(rest, new Set(["name", "kind"]));
  const subcommand = args.positionals[0];
  const db = openInitializedDb(ctx);
  try {
    const service = new WorkboardService(db);
    const actor = resolveActor(service, ctx.globalArgs);
    if (subcommand === "add") {
      const name = value(args, "name");
      const kind = value(args, "kind") ?? "agent";
      if (name === undefined || name.length === 0) fail("--name <name> is required");
      if (kind !== "human" && kind !== "agent") fail(`--kind must be human or agent, got '${kind}'`);
      const created = service.createParticipant(actor, { name, kind });
      if (flag(ctx.globalArgs, "json")) printJson(created);
      else console.log(`Created participant #${created.id}: ${created.name} (${created.kind})`);
      return 0;
    }
    if (subcommand === "rename") {
      const current = args.positionals[1];
      const newName = value(args, "name");
      if (current === undefined || current.length === 0) fail("a participant is required: workboard participant rename <name> --name <new>");
      if (newName === undefined || newName.length === 0) fail("--name <new name> is required");
      const lowered = current.toLowerCase();
      const target = service.listParticipants(actor).find((participant) => participant.name.toLowerCase() === lowered);
      if (target === undefined) fail(`no participant named '${current}'`);
      try {
        const renamed = service.renameParticipant(actor, target.id, { name: newName });
        if (flag(ctx.globalArgs, "json")) printJson(renamed);
        else console.log(`Renamed participant #${renamed.id} to ${renamed.name}`);
      } catch (error) {
        if (error instanceof WorkboardError && error.code === "CONFLICT") {
          fail(`a participant named '${newName}' already exists`);
        }
        if (error instanceof WorkboardError && (error.code === "VALIDATION")) {
          fail(error instanceof Error ? error.message : String(error));
        }
        throw error;
      }
      return 0;
    }
    // Default: list participants.
    const participants = service.listParticipants(actor);
    if (flag(ctx.globalArgs, "json")) printJson(participants);
    else for (const participant of participants) console.log(`#${participant.id} ${participant.name} (${participant.kind})`);
    return 0;
  } finally {
    db.close();
  }
}
