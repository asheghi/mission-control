import { WorkboardService } from "../app/workboard";
import type { CommandContext } from "../cli";
import { parseArgs } from "./parseArgs";
import { fail } from "./fail";
import { openInitializedDb } from "./openInitializedDb";
import { resolveActor } from "./resolveActor";
import { flag } from "./flag";
import { printJson } from "./printJson";

export function runRelationship(ctx: CommandContext, rest: readonly string[]): number {
  const args = parseArgs(rest, new Set());
  const action = args.positionals[0];
  const itemId = Number(args.positionals[1]);
  if (!Number.isSafeInteger(itemId) || itemId <= 0) fail("relationship requires an item id");
  const db = openInitializedDb(ctx);
  try {
    const service = new WorkboardService(db);
    const actor = resolveActor(service, ctx.globalArgs);
    if (action === "add") {
      const name = args.positionals[2];
      const targetId = Number(args.positionals[3]);
      if (name === undefined || !Number.isSafeInteger(targetId) || targetId <= 0) {
        fail("usage: workboard relationship add <id> <name> <target-id>");
      }
      const result = service.createRelationship(actor, itemId, { name, itemId: targetId });
      if (flag(ctx.globalArgs, "json")) printJson(result);
      else console.log(`Added ${name} relationship from #${itemId} to #${targetId}`);
      return 0;
    }
    if (action === "remove") {
      const relationshipId = Number(args.positionals[2]);
      if (!Number.isSafeInteger(relationshipId) || relationshipId <= 0) {
        fail("usage: workboard relationship remove <id> <relationship-id>");
      }
      const result = service.deleteRelationship(actor, itemId, { relationshipId });
      if (flag(ctx.globalArgs, "json")) printJson(result);
      else console.log(`Removed relationship #${relationshipId} from item #${itemId}`);
      return 0;
    }
    if (action === "list") {
      const detail = service.getItem(actor, itemId);
      const relationships = {
        parent: detail.parent,
        children: detail.children,
        related: detail.related,
        predecessors: detail.predecessors,
        successors: detail.successors,
        duplicates: detail.duplicates,
        duplicateOf: detail.duplicateOf,
      };
      if (flag(ctx.globalArgs, "json")) printJson(relationships);
      else for (const [name, value] of Object.entries(relationships)) {
        const count = value === null ? 0 : Array.isArray(value) ? value.length : 1;
        console.log(`${name}: ${count}`);
      }
      return 0;
    }
    fail("relationship action must be add, remove, or list");
  } finally {
    db.close();
  }
}
