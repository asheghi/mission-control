import { resolveItemQuery, type RawItemQuery } from "../app/item-query";
import { WorkboardService } from "../app/workboard";
import type { CommandContext } from "../cli";
import { parseArgs } from "./parseArgs";
import { openInitializedDb } from "./openInitializedDb";
import { resolveActor } from "./resolveActor";
import { value } from "./value";
import { flag } from "./flag";
import { printJson } from "./printJson";

export function runList(ctx: CommandContext, rest: readonly string[]): number {
  const args = parseArgs(rest, new Set(["status", "type", "assignee", "label", "q", "limit", "cursor", "due-before", "priority", "due-from", "due-to", "sort"]));
  const db = openInitializedDb(ctx);
  try {
    const service = new WorkboardService(db);
    const actor = resolveActor(service, ctx.globalArgs);
    const raw: RawItemQuery = {
      ...(value(args, "status") !== undefined ? { status: value(args, "status") } : {}),
      ...(value(args, "type") !== undefined ? { type: value(args, "type") } : {}),
      ...(value(args, "assignee") !== undefined ? { assignee: value(args, "assignee") } : {}),
      ...(value(args, "label") !== undefined ? { label: value(args, "label") } : {}),
      ...(value(args, "q") !== undefined ? { q: value(args, "q") } : {}),
      ...(value(args, "due-before") !== undefined ? { dueBefore: value(args, "due-before") } : {}),
      ...(value(args, "priority") !== undefined ? { priority: value(args, "priority") } : {}),
      ...(value(args, "due-from") !== undefined ? { dueFrom: value(args, "due-from") } : {}),
      ...(value(args, "due-to") !== undefined ? { dueTo: value(args, "due-to") } : {}),
      ...(value(args, "sort") !== undefined ? { sort: value(args, "sort") } : {}),
      ...(value(args, "limit") !== undefined ? { limit: Number(value(args, "limit")) } : {}),
      ...(value(args, "cursor") !== undefined ? { cursor: value(args, "cursor") } : {}),
    };
    const { filter, emptyResult } = resolveItemQuery(service, actor, raw);
    const result = emptyResult ? { items: [], nextCursor: null as string | null } : service.listItems(actor, filter);
    if (flag(ctx.globalArgs, "json")) {
      printJson({ items: result.items, nextCursor: result.nextCursor });
    } else {
      for (const item of result.items) {
        const assignee = item.assignee === null ? "" : ` @${item.assignee.name}`;
        const labels = item.labels.length > 0 ? ` [${item.labels.map((label) => label.name).join(", ")}]` : "";
        const due = item.dueDate === null ? "" : ` due ${item.dueDate}`;
        console.log(`#${item.id} [${item.type}] [${item.status}] (P${item.priority}) ${item.title}${assignee}${labels}${due}`);
      }
      if (result.nextCursor !== null) {
        console.log(`— next page: --cursor ${result.nextCursor}`);
      }
      console.log(`(${result.items.length} item(s))`);
    }
    return 0;
  } finally {
    db.close();
  }
}
