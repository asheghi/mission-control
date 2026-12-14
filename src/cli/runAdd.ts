import { WorkboardService } from "../app/workboard";
import type { CommandContext } from "../cli";
import { parseArgs } from "./parseArgs";
import { fail } from "./fail";
import { openInitializedDb } from "./openInitializedDb";
import { resolveActor } from "./resolveActor";
import { value } from "./value";
import { resolveAssigneeArg } from "./resolveAssigneeArg";
import { ensureLabels } from "./ensureLabels";
import { flag } from "./flag";
import { printJson } from "./printJson";

export function runAdd(ctx: CommandContext, rest: readonly string[]): number {
  const args = parseArgs(rest, new Set(["body", "priority", "labels", "assignee", "type", "parent", "due", "estimate"]));
  const title = args.positionals[0];
  if (title === undefined || title.length === 0) fail("a title is required: workboard add <title>");

  const db = openInitializedDb(ctx);
  try {
    const service = new WorkboardService(db);
    const actor = resolveActor(service, ctx.globalArgs);
    const labelsRaw = value(args, "labels");
    const detail = service.createItem(actor, {
      title,
      ...(value(args, "body") !== undefined ? { body: value(args, "body") } : {}),
      ...(value(args, "priority") !== undefined ? { priority: Number(value(args, "priority")) } : {}),
      ...(value(args, "type") !== undefined ? { type: value(args, "type") } : {}),
      ...(value(args, "parent") !== undefined ? { parentId: Number(value(args, "parent")) } : {}),
      ...(value(args, "assignee") !== undefined ? { assigneeId: resolveAssigneeArg(service, actor, value(args, "assignee")) } : {}),
      ...(labelsRaw !== undefined ? { labels: ensureLabels(service, actor, labelsRaw) } : {}),
      ...(value(args, "due") !== undefined ? { dueDate: value(args, "due") } : {}),
      ...(value(args, "estimate") !== undefined ? { estimate: Number(value(args, "estimate")) } : {}),
    });
    if (flag(ctx.globalArgs, "json")) printJson(detail);
    else console.log(`Created item #${detail.item.id}: ${detail.item.title}`);
    return 0;
  } finally {
    db.close();
  }
}
