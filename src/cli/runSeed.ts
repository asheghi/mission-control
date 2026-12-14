import { seedBoard } from "../dev/seed/seedBoard";
import type { CommandContext } from "../cli";
import { parseArgs } from "./parseArgs";
import { flag } from "./flag";
import { openInitializedDb } from "./openInitializedDb";
import { printJson } from "./printJson";

export function runSeed(ctx: CommandContext, rest: readonly string[]): number {
  const args = parseArgs(rest, new Set());
  const reset = flag(args, "reset");
  const db = openInitializedDb(ctx);
  try {
    const summary = seedBoard(db, { reset });
    if (flag(ctx.globalArgs, "json")) {
      printJson(summary);
    } else {
      console.log(`Seeded ${summary.totalItems} work item(s) in ${ctx.dataDir}`);
      console.log(
        `  ${summary.participants} participant(s), ${summary.labels} label(s), ` +
          `${summary.items} item(s), ${summary.comments} comment(s), ${summary.relationships} relationship(s)`,
      );
      if (summary.reset) console.log("  (existing work items were replaced)");
      console.log("");
      console.log("This is development data. Do not run it against a board you care about.");
    }
    return 0;
  } finally {
    db.close();
  }
}
