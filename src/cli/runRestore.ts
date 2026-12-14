import { claimRestoreLock } from "../maintenance/serve-lock/claimRestoreLock";
import { PID_LOCK_ERROR } from "../maintenance/serve-lock/PID_LOCK_ERROR";
import { releaseRestoreLock } from "../maintenance/serve-lock/releaseRestoreLock";
import { resolveBlobStore } from "../storage/config/resolveBlobStore";
import { preflightRestore } from "../maintenance/backup/preflightRestore";
import { restoreDatabase } from "../maintenance/backup/restoreDatabase";
import { bundleDatabasePath } from "../maintenance/bundle/bundleDatabasePath";
import { restoreBundleBlobs } from "../maintenance/bundle/restoreBundleBlobs";
import { mkdirSync, realpathSync, statSync } from "node:fs";
import type { CommandContext } from "../cli";
import { parseArgs } from "./parseArgs";
import { value } from "./value";
import { fail } from "./fail";
import { flag } from "./flag";
import { printJson } from "./printJson";

export async function runRestore(ctx: CommandContext, rest: readonly string[]): Promise<number> {
  const args = parseArgs(rest, new Set(["input"]));
  const input = value(args, "input") ?? args.positionals[0];
  if (input === undefined) fail("--input <file> is required");

  // A directory is a backup bundle: its bytes go into storage before the
  // database is swapped. A plain file is a database snapshot from
  // `backup --database-only`.
  const isBundle = statSync(input, { throwIfNoEntry: false })?.isDirectory() === true;
  const databaseSource = isBundle ? bundleDatabasePath(input) : input;

  // Take the lock before preflight. `serve` performs the complementary
  // check/claim/recheck handshake, so either it publishes its PID first and this
  // preflight refuses, or this lock appears first and serve refuses. There is no
  // unprotected interval in which both can decide to proceed.
  mkdirSync(ctx.dataDir, { recursive: true });
  // Pin this command to the directory we lock, even if its symlink alias is
  // retargeted while asynchronous serving/restoring work is in progress.
  ctx = { ...ctx, dataDir: realpathSync(ctx.dataDir) };
  const restoreHolder = claimRestoreLock(ctx.dataDir);
  if (restoreHolder !== null) {
    if (restoreHolder === PID_LOCK_ERROR) fail(`cannot lock ${ctx.dataDir} for restore`);
    fail(`another restore (pid ${restoreHolder}) is already replacing ${ctx.dataDir}`);
  }

  try {
    // Establish that this restore will actually be permitted BEFORE writing any
    // attachment bytes. Without this, a restore refused for a missing --force or
    // a live server would still have added or overwritten objects in storage.
    try {
      preflightRestore(ctx.dataDir, databaseSource, { force: flag(args, "force") });
    } catch (error) {
      fail(error instanceof Error ? error.message : String(error));
    }

    let restoredBlobs: { restored: number; skipped: number } | null = null;
    if (isBundle) {
      const { store } = resolveBlobStore({ dataDir: ctx.dataDir });
      try {
        restoredBlobs = await restoreBundleBlobs({ bundlePath: input, blobs: store });
      } catch (error) {
        fail(error instanceof Error ? error.message : String(error));
      }
    }

    try {
      restoreDatabase(ctx.dataDir, databaseSource, { force: flag(args, "force") });
    } catch (error) {
      fail(error instanceof Error ? error.message : String(error));
    }
    if (flag(ctx.globalArgs, "json")) {
      printJson({ restored: true, dataDir: ctx.dataDir, ...(restoredBlobs ?? {}) });
    } else {
      console.log(`Restored ${input} into ${ctx.dataDir}`);
      if (restoredBlobs !== null) {
        console.log(`  ${restoredBlobs.restored} attachment blob(s) written, ${restoredBlobs.skipped} already present`);
      }
    }
    return 0;
  } finally {
    releaseRestoreLock(ctx.dataDir);
  }
}
