import { resolveBlobStore } from "../storage/config/resolveBlobStore";
import { backupDatabase } from "../maintenance/backup/backupDatabase";
import { createBundle } from "../maintenance/bundle/createBundle";
import { defaultBundlePath } from "../maintenance/bundle/defaultBundlePath";
import type { CommandContext } from "../cli";
import { parseArgs } from "./parseArgs";
import { value } from "./value";
import { flag } from "./flag";
import { openInitializedDb } from "./openInitializedDb";
import { printJson } from "./printJson";
import { fail } from "./fail";

export async function runBackup(ctx: CommandContext, rest: readonly string[]): Promise<number> {
  // `--database-only` is a boolean: listing it here would make the parser
  // consume the next token as its value, the convention every other flag follows.
  const args = parseArgs(rest, new Set(["output"]));
  const explicitOutput = value(args, "output");
  const databaseOnly = flag(args, "database-only");
  // What `--output` names decides the shape, so an existing call that asks for
  // `snap.db` keeps getting exactly that file. A bundle is a directory, and
  // silently turning a requested file into a directory would be a trap.
  const bundleOutput =
    explicitOutput === undefined
      ? defaultBundlePath(ctx.dataDir, new Date())
      : explicitOutput.endsWith(".db")
        ? null
        : explicitOutput;
  const output = bundleOutput ?? explicitOutput ?? defaultBundlePath(ctx.dataDir, new Date());
  const db = openInitializedDb(ctx);
  try {
    if (databaseOnly || bundleOutput === null) {
      // An explicit, clearly-labelled escape hatch: this really does omit the
      // attachment bytes, so it is never the default.
      backupDatabase(db, output);
      if (flag(ctx.globalArgs, "json")) printJson({ backup: output, attachments: "omitted" });
      else console.log(`Database-only backup written to ${output} (attachments omitted)`);
      return 0;
    }
    const { store } = resolveBlobStore({ dataDir: ctx.dataDir });
    const result = await createBundle({ dataDir: ctx.dataDir, db, blobs: store, outputPath: output, now: new Date() });
    if (flag(ctx.globalArgs, "json")) {
      printJson({ backup: result.path, attachmentCount: result.attachmentCount, totalBytes: result.totalBytes });
    } else {
      console.log(`Backup written to ${result.path}`);
      console.log(`  ${result.attachmentCount} attachment(s), ${result.totalBytes} byte(s) of media, plus the database`);
    }
    return 0;
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error));
  } finally {
    db.close();
  }
}
