import { systemClock } from "../domain/types/systemClock";
import { LOCAL_ACTOR_BOOTSTRAP } from "../app/LOCAL_ACTOR_BOOTSTRAP";
import { WorkboardService } from "../app/workboard";
import { issueToken } from "../auth/service/issueToken";
import { initializeDatabase } from "../db/database/initializeDatabase";
import { configFromFlags } from "../storage/config/configFromFlags";
import { effectiveStorageConfig } from "../storage/config/effectiveStorageConfig";
import { readStorageConfig } from "../storage/config/readStorageConfig";
import { resolveBlobStore } from "../storage/config/resolveBlobStore";
import { sameBlobLocation } from "../storage/config/sameBlobLocation";
import { writeStorageConfig } from "../storage/config/writeStorageConfig";
import type { CommandContext } from "../cli";
import { parseArgs } from "./parseArgs";
import { STORAGE_FLAGS } from "./STORAGE_FLAGS";
import { value } from "./value";
import { storageFlagsFrom } from "./storageFlagsFrom";
import { countCommittedAttachments } from "./countCommittedAttachments";
import { flag } from "./flag";
import { fail } from "./fail";
import { describeStorage } from "./describeStorage";
import { printJson } from "./printJson";

// ---------------------------------------------------------------------------
// Commands

export function runInit(ctx: CommandContext, rest: readonly string[]): number {
  const args = parseArgs(rest, new Set(["admin", ...STORAGE_FLAGS]));
  const db = initializeDatabase(ctx.dataDir);
  try {
    // Storage is chosen here, once, and remembered for every later command.
    // Only the flags actually given are applied, so re-running init to change
    // one setting never discards the others; with no flags at all, an existing
    // configuration is left exactly as it is.
    const existing = readStorageConfig(ctx.dataDir);
    const hasStorageFlags = [...STORAGE_FLAGS].some((name) => value(args, name) !== undefined);
    const storage = configFromFlags(ctx.dataDir, storageFlagsFrom(args), existing);
    // Moving the blob location strands every existing attachment: the rows keep
    // their keys, but the new backend has none of the objects. Refusing to do it
    // silently is the difference between a config change and data loss.
    //
    // The comparison is against the location the board is *effectively* using,
    // not against the config file: a board with no file is on the filesystem
    // default, and moving it away from there strands blobs just the same.
    const effective = effectiveStorageConfig(ctx.dataDir);
    if (!sameBlobLocation(effective, storage)) {
      const attachments = countCommittedAttachments(db);
      if (attachments > 0 && !flag(args, "force")) {
        fail(
          `refusing to change attachment storage from ${describeStorage(effective)} to ${describeStorage(storage)}: ` +
            `${attachments} attachment(s) still live in the current location. ` +
            "Copy them across first, or pass --force to accept that they become unreachable.",
        );
      }
    }
    if (existing !== null || hasStorageFlags) writeStorageConfig(ctx.dataDir, storage);
    const service = new WorkboardService(db, systemClock, undefined, {
      blobs: resolveBlobStore({ dataDir: ctx.dataDir, config: storage }).store,
    });
    const firstInit = service.listParticipants(LOCAL_ACTOR_BOOTSTRAP).length === 0;
    const adminName = value(args, "admin") === "" ? "admin" : value(args, "admin") ?? "admin";
    let bootstrapToken: string | undefined;
    if (firstInit) {
      const admin = service.createParticipant(LOCAL_ACTOR_BOOTSTRAP, { name: adminName, kind: "human" });
      // The bootstrap token always exists (it is the only credential the init
      // output could ever print again — plaintext is never persisted, the DB
      // stores a hash). --hide-token only suppresses the printing.
      bootstrapToken = issueToken(db, { participantId: admin.id, name: "bootstrap", now: systemClock.now() }).plaintext;
      if (flag(args, "hide-token")) bootstrapToken = undefined;
    }
    const storageSummary = describeStorage(storage);
    const message = `Initialized workboard at ${ctx.dataDir}`;
    if (flag(ctx.globalArgs, "json")) {
      printJson({
        dataDir: ctx.dataDir,
        initialized: true,
        storage: { ...storage },
        ...(bootstrapToken ? { token: bootstrapToken } : {}),
      });
    } else {
      console.log(message);
      console.log(`Attachments: ${storageSummary}`);
      if (bootstrapToken !== undefined) {
        console.error("Store this token now; it is not shown again.");
        console.log(bootstrapToken);
      }
    }
    return 0;
  } finally {
    db.close();
  }
}
