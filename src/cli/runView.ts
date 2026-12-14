import { WorkboardService } from "../app/workboard";
import type { CommandContext } from "../cli";
import { parseArgs } from "./parseArgs";
import { fail } from "./fail";
import { openInitializedDb } from "./openInitializedDb";
import { resolveActor } from "./resolveActor";
import { flag } from "./flag";
import { printJson } from "./printJson";

export function runView(ctx: CommandContext, rest: readonly string[]): number {
  const args = parseArgs(rest, new Set());
  const idRaw = args.positionals[0];
  const id = Number(idRaw);
  if (!Number.isInteger(id) || id <= 0) fail("an item id is required: workboard view <id>");
  const db = openInitializedDb(ctx);
  try {
    const service = new WorkboardService(db);
    const actor = resolveActor(service, ctx.globalArgs);
    const detail = service.getItem(actor, id);
    if (flag(ctx.globalArgs, "json")) {
      printJson(detail);
      return 0;
    }
    const item = detail.item;
    console.log(`#${item.id} [${item.type}] [${item.status}] (P${item.priority}) ${item.title}`);
    if (item.body.length > 0) console.log(item.body);
    const meta: string[] = [];
    if (item.assignee !== null) meta.push(`assignee: @${item.assignee.name}`);
    if (item.labels.length > 0) meta.push(`labels: ${item.labels.map((label) => label.name).join(", ")}`);
    meta.push(`created by #${item.createdBy}`);
    if (item.dueDate !== null) meta.push(`due: ${item.dueDate}`);
    if (item.estimate !== null) meta.push(`estimate: ${item.estimate}`);
    if (item.closedAt !== null) meta.push(`closed: ${item.closedAt}`);
    if (meta.length > 0) console.log(meta.join(" | "));
    if (detail.parent !== null) console.log(`  parent: #${detail.parent.id} ${detail.parent.title}`);
    for (const child of detail.children) console.log(`  child: #${child.id} ${child.title}`);
    for (const relation of [
      ...detail.related,
      ...detail.predecessors,
      ...detail.successors,
      ...detail.duplicates,
      ...(detail.duplicateOf === null ? [] : [detail.duplicateOf]),
    ]) console.log(`  ${relation.name}: #${relation.item.id} ${relation.item.title} (relationship #${relation.id})`);
    for (const comment of detail.comments) {
      console.log(`  > @${comment.author.name}: ${comment.body}`);
    }
    for (const entry of detail.history) {
      const change =
        entry.oldValue === null && entry.newValue === null
          ? entry.field
          : `${entry.field}: ${entry.oldValue ?? "∅"} → ${entry.newValue ?? "∅"}`;
      console.log(`  * ${change} (by @${entry.actorName})`);
    }
    return 0;
  } finally {
    db.close();
  }
}
