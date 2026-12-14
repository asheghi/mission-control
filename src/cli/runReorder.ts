import { WorkboardService } from "../app/workboard";
import type { CommandContext } from "../cli";
import { parseArgs } from "./parseArgs";
import { fail } from "./fail";
import { value } from "./value";
import { openInitializedDb } from "./openInitializedDb";
import { resolveActor } from "./resolveActor";
import { flag } from "./flag";
import { printJson } from "./printJson";

export function runReorder(ctx: CommandContext, rest: readonly string[]): number {
  const args = parseArgs(rest, new Set(["parent", "before"]));
  const itemId = Number(args.positionals[0]);
  if (!Number.isSafeInteger(itemId) || itemId <= 0) fail("reorder requires an item id");
  const parentRaw = value(args, "parent");
  if (parentRaw === undefined) fail("--parent <id|root> is required");
  const parentId = parentRaw === "root" ? null : Number(parentRaw);
  if (parentId !== null && (!Number.isSafeInteger(parentId) || parentId <= 0)) fail("invalid parent id");
  const beforeRaw = value(args, "before");
  const beforeId = beforeRaw === undefined || beforeRaw === "end" ? null : Number(beforeRaw);
  if (beforeId !== null && (!Number.isSafeInteger(beforeId) || beforeId <= 0)) fail("invalid before id");
  const db = openInitializedDb(ctx);
  try {
    const service = new WorkboardService(db);
    const actor = resolveActor(service, ctx.globalArgs);
    const result = service.reorderItem(actor, itemId, { parentId, beforeId });
    if (flag(ctx.globalArgs, "json")) printJson(result);
    else console.log(`Moved item #${itemId} to position ${result.backlogPosition}`);
    return 0;
  } finally {
    db.close();
  }
}
