// Regression tests for defects found by adversarial review.
//
// Each case reproduces a specific failure that shipped once: a bundle that could
// publish arbitrary files, a backup whose manifest described a different moment
// than its database, a restore that kept corrupt bytes, an upload cap that was
// documented but not enforced, a maintenance pass that deleted a live upload,
// and a deletion queue that stranded objects. They are grouped here so the
// reason each assertion exists is legible next to the others.
import { describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { initializeDatabase } from "../../../src/db/database/initializeDatabase";
import { WorkboardService } from "../../../src/app/workboard";
import { FilesystemBlobStore } from "../../../src/storage/fs/FilesystemBlobStore";
import { streamBody } from "../../../src/api/response/streamBody";
import { MAX_UPLOAD_BYTES } from "../../../src/app/attachment-policy/MAX_UPLOAD_BYTES";
import { BUNDLE_MANIFEST_NAME } from "../../../src/maintenance/bundle/BUNDLE_MANIFEST_NAME";
import { createBundle } from "../../../src/maintenance/bundle/createBundle";
import { readBundleManifest } from "../../../src/maintenance/bundle/readBundleManifest";
import { verifyBundle } from "../../../src/maintenance/bundle/verifyBundle";
import type { Actor } from "../../../src/domain/types";
import { makeBoard } from "../../helpers/attachments/makeBoard";
import { disposeBoard } from "../../helpers/attachments/disposeBoard";
import { uploadToBoard } from "../../helpers/attachments/uploadToBoard";
import { media } from "../../helpers/attachments/mediaFixtures";
import { expectRejects } from "../../helpers/expectRejects";

const { PNG } = media;

describe("deletion queue and upload lifecycle", () => {
  test("one drain pass clears a cascade larger than the batch size", async () => {
    const fixture = makeBoard();
    try {
      const count = 120;
      for (let index = 0; index < count; index += 1) await uploadToBoard(fixture, PNG, "image/png", `f${index}.png`);
      fixture.service.deleteItem(fixture.actor, fixture.itemId);
      expect((fixture.db.query("SELECT COUNT(*) AS n FROM blob_deletions").get() as { n: number }).n).toBe(count);

      // A single batch would leave most of these stranded, and nothing in the
      // product calls drain again.
      const result = await fixture.service.drainBlobDeletions();
      expect(result.deleted).toBe(count);
      expect((fixture.db.query("SELECT COUNT(*) AS n FROM blob_deletions").get() as { n: number }).n).toBe(0);
      const keys: string[] = [];
      for await (const key of fixture.blobs.listKeys()) keys.push(key);
      expect(keys).toEqual([]);
    } finally {
      disposeBoard(fixture);
    }
  });

  test("a failed upload leaves no queue row behind", async () => {
    const fixture = makeBoard();
    try {
      // A store that refuses to write, so the cleanup path runs.
      const failing = new WorkboardService(fixture.db, undefined, undefined, {
        blobs: {
          put: () => Promise.reject(new Error("write failed")),
          open: () => Promise.resolve(null),
          stat: () => Promise.resolve(null),
          delete: () => Promise.resolve(),
          listKeys: async function* () {},
        },
      });
      await expectRejects(failing.uploadAttachment(fixture.actor, {
          itemId: fixture.itemId,
          declaredMediaType: "image/png",
          filename: "a.png",
          body: streamBody(new Request("http://localhost/upload", { method: "POST", body: new Blob([PNG]).stream() }), MAX_UPLOAD_BYTES, 64),
        }),);
      expect((fixture.db.query("SELECT COUNT(*) AS n FROM attachments").get() as { n: number }).n).toBe(0);
      // Deleting the pending row queued its key; the immediate cleanup has to
      // clear that entry, or the queue grows forever with objects already gone.
      expect((fixture.db.query("SELECT COUNT(*) AS n FROM blob_deletions").get() as { n: number }).n).toBe(0);
    } finally {
      disposeBoard(fixture);
    }
  });

  test("a sweep cannot delete an upload that is still running", async () => {
    let nowMs = Date.parse("2026-01-01T00:00:00.000Z");
    const fixture = makeBoard({ now: () => new Date(nowMs).toISOString() });
    try {
      // Emits its prefix, then stalls while the clock jumps past the grace window.
      const slow = new ReadableStream<Uint8Array>({
        async start(controller) {
          controller.enqueue(new Uint8Array(PNG.subarray(0, 64)));
          await new Promise((resolve) => setTimeout(resolve, 250));
          controller.enqueue(new Uint8Array(PNG.subarray(64)));
          controller.close();
        },
      });
      const pending = fixture.service.uploadAttachment(fixture.actor, {
        itemId: fixture.itemId,
        declaredMediaType: "image/png",
        filename: "slow.png",
        body: streamBody(new Request("http://localhost/upload", { method: "POST", body: slow }), MAX_UPLOAD_BYTES, 64),
      });

      await new Promise((resolve) => setTimeout(resolve, 60));
      nowMs += 16 * 60 * 1000;
      // Age alone says "abandoned"; the lease says otherwise, and a 250 MiB
      // video can legitimately outlast any fixed grace window.
      expect((await fixture.service.sweepPendingAttachments({ graceMs: 15 * 60 * 1000 })).removed).toBe(0);
      const attachment = await pending;
      expect(attachment.sizeBytes).toBe(PNG.byteLength);
    } finally {
      disposeBoard(fixture);
    }
  });

  test("a sweep still reclaims a genuinely abandoned row", async () => {
    const fixture = makeBoard();
    try {
      fixture.db.run(
        "INSERT INTO attachments (item_id, storage_key, filename, media_type, state, created_by, created_at) VALUES (?,?,?,?,'pending',?,?)",
        [fixture.itemId, "attachments/zz/abandoned", "abandoned.png", "image/png", fixture.actor.participantId, "2020-01-01T00:00:00.000Z"],
      );
      expect((await fixture.service.sweepPendingAttachments({ graceMs: 60_000 })).removed).toBe(1);
      expect((fixture.db.query("SELECT COUNT(*) AS n FROM attachments").get() as { n: number }).n).toBe(0);
    } finally {
      disposeBoard(fixture);
    }
  });
});

describe("second review round", () => {
  test("a failed upload whose cleanup also fails keeps its retry record", async () => {
    const fixture = makeBoard();
    try {
      // The worst case: storage may have written bytes, and the delete fails
      // too. Clearing the queue row here would orphan the object permanently,
      // because that row is the only remaining record of it.
      const stubborn = new WorkboardService(fixture.db, undefined, undefined, {
        blobs: {
          put: () => Promise.reject(new Error("write failed")),
          open: () => Promise.resolve(null),
          stat: () => Promise.resolve(null),
          delete: () => Promise.reject(new Error("delete failed")),
          listKeys: async function* () {},
        },
      });
      await expectRejects(stubborn.uploadAttachment(fixture.actor, {
          itemId: fixture.itemId,
          declaredMediaType: "image/png",
          filename: "a.png",
          body: streamBody(new Request("http://localhost/upload", { method: "POST", body: new Blob([PNG]).stream() }), MAX_UPLOAD_BYTES, 64),
        }),);
      expect((fixture.db.query("SELECT COUNT(*) AS n FROM blob_deletions").get() as { n: number }).n).toBe(1);
    } finally {
      disposeBoard(fixture);
    }
  });

  test("a successful cleanup retires its queue row", async () => {
    const fixture = makeBoard();
    try {
      const failing = new WorkboardService(fixture.db, undefined, undefined, {
        blobs: {
          put: () => Promise.reject(new Error("write failed")),
          open: () => Promise.resolve(null),
          stat: () => Promise.resolve(null),
          delete: () => Promise.resolve(),
          listKeys: async function* () {},
        },
      });
      await expectRejects(failing.uploadAttachment(fixture.actor, {
          itemId: fixture.itemId,
          declaredMediaType: "image/png",
          filename: "a.png",
          body: streamBody(new Request("http://localhost/upload", { method: "POST", body: new Blob([PNG]).stream() }), MAX_UPLOAD_BYTES, 64),
        }),);
      expect((fixture.db.query("SELECT COUNT(*) AS n FROM blob_deletions").get() as { n: number }).n).toBe(0);
    } finally {
      disposeBoard(fixture);
    }
  });

  test("deleting an item works off the deletion queue it created", async () => {
    const fixture = makeBoard();
    try {
      for (let index = 0; index < 4; index += 1) await uploadToBoard(fixture, PNG, "image/png", `f${index}.png`);
      fixture.service.deleteItem(fixture.actor, fixture.itemId);
      // The drain is fire-and-forget from a synchronous delete, so the queue is
      // given a turn to work off before the assertion.
      await new Promise((resolve) => setTimeout(resolve, 250));

      // Nothing else in the product calls drain for this path, so if the delete
      // does not, these objects stay forever.
      expect((fixture.db.query("SELECT COUNT(*) AS n FROM blob_deletions").get() as { n: number }).n).toBe(0);
      const keys: string[] = [];
      for await (const key of fixture.blobs.listKeys()) keys.push(key);
      expect(keys).toEqual([]);
    } finally {
      disposeBoard(fixture);
    }
  });

  test("attachment events carry the owning item, for both parents", async () => {
    const dir = mkdtempSync(join(tmpdir(), "wb-reg-ev-"));
    const db = initializeDatabase(dir);
    const blobs = new FilesystemBlobStore({ directory: join(dir, "blobs") });
    const seen: Array<{ type: string; itemId: number | null }> = [];
    const service = new WorkboardService(db, undefined, { publish: (type, itemId) => seen.push({ type, itemId: itemId ?? null }) }, { blobs });
    try {
      const alice = service.createParticipant({ participantId: 0, name: "bootstrap", kind: "human" }, { name: "alice", kind: "human" });
      const actor: Actor = { participantId: alice.id, name: "alice", kind: "human" };
      const itemId = service.createItem(actor, { title: "t" }).item.id;
      const body = () =>
        streamBody(new Request("http://localhost/upload", { method: "POST", body: new Blob([PNG]).stream() }), MAX_UPLOAD_BYTES, 64);

      const itemAttachment = await service.uploadAttachment(actor, {
        itemId, declaredMediaType: "image/png", filename: "i.png", body: body(),
      });
      expect(seen.at(-1)).toEqual({ type: "attachment.created", itemId });

      // A comment attachment used to publish `comment.created` with a null item
      // id, which told every open client nothing about what had changed.
      const comment = service.addComment(actor, itemId, { body: "look" }).comment;
      await service.uploadAttachment(actor, { commentId: comment.id, declaredMediaType: "image/png", filename: "c.png", body: body() });
      expect(seen.at(-1)).toEqual({ type: "attachment.created", itemId });

      // Deletion was declared as an event type but never published.
      seen.length = 0;
      await service.deleteAttachment(actor, itemAttachment.id);
      expect(seen).toContainEqual({ type: "attachment.deleted", itemId });
    } finally {
      db.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("verification hashes a large object without buffering it", async () => {
    const fixture = makeBoard();
    const bundle = join(fixture.dir, "b.bin");
    try {
      // 24 MiB is enough to make an in-memory hash visible without slowing the
      // suite: reading the whole file would allocate at least that much.
      const size = 24 * 1024 * 1024;
      const body = new Uint8Array(size);
      body.set([0x1a, 0x45, 0xdf, 0xa3], 0);
      body.set([0x42, 0x82, 0x84], 4);
      body.set(new TextEncoder().encode("webm"), 7);
      await uploadToBoard(fixture, body, "video/webm", "big.webm");
      await createBundle({ dataDir: fixture.dir, db: fixture.db, blobs: fixture.blobs, outputPath: bundle, now: new Date() });

      const before = process.memoryUsage().heapUsed;
      expect(verifyBundle(bundle).ok).toBe(true);
      const growth = process.memoryUsage().heapUsed - before;
      // A buffering implementation allocates the object's full size; a streamed
      // one stays far below it.
      expect(growth).toBeLessThan(size / 2);
    } finally {
      disposeBoard(fixture);
    }
  });

  test("a manifest naming one attachment twice is refused", async () => {
    const fixture = makeBoard();
    const bundle = join(fixture.dir, "b.bin");
    try {
      await uploadToBoard(fixture, PNG);
      await createBundle({ dataDir: fixture.dir, db: fixture.db, blobs: fixture.blobs, outputPath: bundle, now: new Date() });
      const manifest = readBundleManifest(bundle);
      // The cross-check keeps one entry per id while restore iterates all of
      // them, so a duplicate could write an unverified storage key.
      const duplicated = {
        ...manifest,
        entries: [manifest.entries[0], { ...(manifest.entries[0] as object), storageKey: "attachments/evil/key" }],
      };
      writeFileSync(join(bundle, BUNDLE_MANIFEST_NAME), JSON.stringify(duplicated));
      expect(() => readBundleManifest(bundle)).toThrow(/appears more than once/);
      expect(verifyBundle(bundle).ok).toBe(false);
    } finally {
      disposeBoard(fixture);
    }
  });
});
