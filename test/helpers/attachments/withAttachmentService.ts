import type { Database } from "bun:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { initializeDatabase } from "../../../src/db/database/initializeDatabase";
import { WorkboardService } from "../../../src/app/workboard";
import { FilesystemBlobStore } from "../../../src/storage/fs/FilesystemBlobStore";
import type { Actor } from "../../../src/domain/types";

export interface ServiceFixture {
  readonly db: Database;
  readonly blobs: FilesystemBlobStore;
  readonly service: WorkboardService;
  readonly actor: Actor;
  readonly itemId: number;
  readonly dir: string;
}

export function withAttachmentService(fn: (fixture: ServiceFixture) => Promise<void> | void): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), "wb-att-"));
  const db = initializeDatabase(dir);
  const blobs = new FilesystemBlobStore({ directory: join(dir, "blobs") });
  const service = new WorkboardService(db, undefined, undefined, { blobs });
  const boss: Actor = { participantId: 0, name: "bootstrap", kind: "human" };
  const alice = service.createParticipant(boss, { name: "alice", kind: "human" });
  const actor: Actor = { participantId: alice.id, name: "alice", kind: "human" };
  const itemId = service.createItem(actor, { title: "screenshot bug" }).item.id;
  return Promise.resolve(fn({ db, blobs, service, actor, itemId, dir })).finally(() => {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  });
}
