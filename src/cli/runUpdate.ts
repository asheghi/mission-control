import { WorkboardService } from "../app/workboard";
import type { CommandContext } from "../cli";
import { parseArgs } from "./parseArgs";
import { fail } from "./fail";
import { value } from "./value";
import { flag } from "./flag";
import { openInitializedDb } from "./openInitializedDb";
import { resolveActor } from "./resolveActor";
import { resolveAssigneeArg } from "./resolveAssigneeArg";
import { ensureLabels } from "./ensureLabels";
import { printJson } from "./printJson";

export function runUpdate(ctx: CommandContext, rest: readonly string[]): number {
  const args = parseArgs(rest, new Set(["title", "body", "status", "priority", "assignee", "labels", "type", "parent", "due", "estimate"]));
  const id = Number(args.positionals[0]);
  if (!Number.isInteger(id) || id <= 0) fail("an item id is required: workboard update <id> [fields]");
  const patch: Record<string, unknown> = {};
  if (value(args, "title") !== undefined) patch.title = value(args, "title");
  if (value(args, "body") !== undefined) patch.body = value(args, "body");
  if (value(args, "status") !== undefined) patch.status = value(args, "status");
  if (value(args, "priority") !== undefined) patch.priority = Number(value(args, "priority"));
  if (value(args, "type") !== undefined) patch.type = value(args, "type");
  if (value(args, "parent") !== undefined) patch.parentId = Number(value(args, "parent"));
  if (flag(args, "detach")) patch.parentId = null;
  const due = value(args, "due");
  if (due !== undefined) patch.dueDate = due === "none" ? null : due;
  const estimate = value(args, "estimate");
  if (estimate !== undefined) patch.estimate = estimate === "none" ? null : Number(estimate);
  if (flag(args, "unassign")) patch.assigneeId = null;
  else if (value(args, "assignee") !== undefined) {
    const db = openInitializedDb(ctx);
    try {
      const service = new WorkboardService(db);
      const actor = resolveActor(service, ctx.globalArgs);
      patch.assigneeId = resolveAssigneeArg(service, actor, value(args, "assignee"));
    } finally {
      db.close();
    }
  }
  if (value(args, "labels") !== undefined) {
    const db2 = openInitializedDb(ctx);
    try {
      const service2 = new WorkboardService(db2);
      const actor2 = resolveActor(service2, ctx.globalArgs);
      patch.labels = ensureLabels(service2, actor2, value(args, "labels") as string);
    } finally {
      db2.close();
    }
  }

  const db = openInitializedDb(ctx);
  try {
    const service = new WorkboardService(db);
    const actor = resolveActor(service, ctx.globalArgs);
    const result = service.updateItem(actor, id, patch);
    if (flag(ctx.globalArgs, "json")) printJson(result);
    else if (result.changedFields.length === 0) console.log(`No changes for item #${id}`);
    else console.log(`Updated item #${id} (changed: ${result.changedFields.join(", ")})`);
    return 0;
  } finally {
    db.close();
  }
}
