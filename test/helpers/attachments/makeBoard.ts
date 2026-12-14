import type { Database } from "bun:sqlite";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { initializeDatabase } from "../../../src/db/database/initializeDatabase";
import { WorkboardService } from "../../../src/app/workboard";
import { FilesystemBlobStore } from "../../../src/storage/fs/FilesystemBlobStore";
import type { Actor, Clock } from "../../../src/domain/types";

export interface BoardFixture {
  readonly dir: string;
  readonly db: Database;
  readonly blobs: FilesystemBlobStore;
  readonly service: WorkboardService;
  readonly actor: Actor;
  readonly itemId: number;
}

/** A board with blob storage, one participant, and one item. Pair with `disposeBoard`. */
export function makeBoard(clock?: Clock): BoardFixture {
  const dir = mkdtempSync(join(tmpdir(), "wb-reg-"));
  const db = initializeDatabase(dir);
  const blobs = new FilesystemBlobStore({ directory: join(dir, "blobs") });
  const service = new WorkboardService(db, clock, undefined, { blobs });
  const alice = service.createParticipant({ participantId: 0, name: "bootstrap", kind: "human" }, { name: "alice", kind: "human" });
  const actor: Actor = { participantId: alice.id, name: "alice", kind: "human" };
  const itemId = service.createItem(actor, { title: "t" }).item.id;
  return { dir, db, blobs, service, actor, itemId };
}
