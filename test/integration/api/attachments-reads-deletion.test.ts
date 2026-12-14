// Attachment service behaviour: the ordering guarantees, the media checks, and
// the reconciliation paths. These are the claims the design rests on, so each
// one is exercised through the service rather than by inspecting rows.
import { describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { initializeDatabase } from "../../../src/db/database/initializeDatabase";
import { WorkboardService } from "../../../src/app/workboard";
import type { Actor } from "../../../src/domain/types";
import { withAttachmentService } from "../../helpers/attachments/withAttachmentService";
import { uploadBytes } from "../../helpers/attachments/uploadBytes";
import { countRows } from "../../helpers/attachments/countRows";
import { bodyFor } from "../../helpers/attachments/bodyFor";
import { refusingBlobStore } from "../../helpers/attachments/refusingBlobStore";
import { storageKeyOf } from "../../helpers/attachments/storageKeyOf";
import { media } from "../../helpers/attachments/mediaFixtures";
import { expectRejects } from "../../helpers/expectRejects";

const { PNG } = media;

describe("attachment reads", () => {
  test("serves a byte range and reports the full size", async () => {
    await withAttachmentService(async (fixture) => {
      const attachment = await uploadBytes(fixture, PNG, "image/png", { itemId: fixture.itemId });
      const ranged = await fixture.service.openAttachment(fixture.actor, attachment.id, { start: 1, endInclusive: 7 });
      const bytes = new Uint8Array(await new Response(ranged.body).arrayBuffer());
      expect(Array.from(bytes)).toEqual([0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      // The whole-object size, not the slice length: a range response needs both.
      expect(ranged.size).toBe(PNG.byteLength);
    });
  });

  test("reports an unusable range as a failure rather than a short read", async () => {
    await withAttachmentService(async (fixture) => {
      const attachment = await uploadBytes(fixture, PNG, "image/png", { itemId: fixture.itemId });
      await expectRejects(fixture.service.openAttachment(fixture.actor, attachment.id, { start: PNG.byteLength + 10, endInclusive: PNG.byteLength + 20 }),);
    });
  });

  test("treats a missing object behind a committed row as corruption", async () => {
    await withAttachmentService(async (fixture) => {
      const attachment = await uploadBytes(fixture, PNG, "image/png", { itemId: fixture.itemId });
      const key = storageKeyOf(fixture, attachment.id);
      await fixture.blobs.delete(key);
      // The board says this exists, so its absence is a fault, not a 404.
      await expectRejects(fixture.service.openAttachment(fixture.actor, attachment.id), /missing/);
    });
  });

  test("refuses unknown ids and unknown parents on listing", async () => {
    await withAttachmentService((fixture) => {
      expect(() => fixture.service.getAttachment(fixture.actor, 999)).toThrow(/was not found/);
      expect(() => fixture.service.listItemAttachments(fixture.actor, 999)).toThrow(/was not found/);
      expect(() => fixture.service.listCommentAttachments(fixture.actor, 999)).toThrow(/was not found/);
    });
  });
});

describe("attachment deletion and reconciliation", () => {
  test("deleting an attachment removes its bytes and drains the queue", async () => {
    await withAttachmentService(async (fixture) => {
      const attachment = await uploadBytes(fixture, PNG, "image/png", { itemId: fixture.itemId });
      const key = storageKeyOf(fixture, attachment.id);
      await fixture.service.deleteAttachment(fixture.actor, attachment.id);
      expect(await fixture.blobs.stat(key)).toBeNull();
      expect(countRows(fixture.db, "SELECT COUNT(*) AS n FROM blob_deletions")).toBe(0);
      expect(() => fixture.service.getAttachment(fixture.actor, attachment.id)).toThrow(/was not found/);
    });
  });

  test("deleting an item removes its attachments' bytes", async () => {
    await withAttachmentService(async (fixture) => {
      const attachment = await uploadBytes(fixture, PNG, "image/png", { itemId: fixture.itemId });
      const key = storageKeyOf(fixture, attachment.id);
      fixture.service.deleteItem(fixture.actor, fixture.itemId);

      // The row is gone immediately, and the delete also works off the queue it
      // created. Asserting the queue still holds the key here would be asserting
      // a defect: nothing else in the product drains for this path, so those
      // bytes would stay forever.
      await fixture.service.drainBlobDeletions();
      expect(await fixture.blobs.stat(key)).toBeNull();
      expect(countRows(fixture.db, "SELECT COUNT(*) AS n FROM blob_deletions")).toBe(0);
      expect(countRows(fixture.db, "SELECT COUNT(*) AS n FROM attachments")).toBe(0);
    });
  });

  test("the queue keeps the key until the bytes are actually gone", async () => {
    await withAttachmentService(async (fixture) => {
      // A store that refuses to delete: the durable record must survive, because
      // it is the only thing that would ever retry the removal.
      const attachment = await uploadBytes(fixture, PNG, "image/png", { itemId: fixture.itemId });
      const key = storageKeyOf(fixture, attachment.id);
      const stubborn = new WorkboardService(fixture.db, undefined, undefined, { blobs: refusingBlobStore() });
      await stubborn.deleteAttachment(fixture.actor, attachment.id);
      expect(countRows(fixture.db, "SELECT COUNT(*) AS n FROM blob_deletions")).toBe(1);
      const row = fixture.db.query("SELECT attempts FROM blob_deletions WHERE storage_key = ?").get(key) as { attempts: number };
      expect(row.attempts).toBe(1);
    });
  });

  test("deleting a comment cascades to its attachments' bytes", async () => {
    await withAttachmentService(async (fixture) => {
      const comment = fixture.service.addComment(fixture.actor, fixture.itemId, { body: "shot" }).comment;
      const attachment = await uploadBytes(fixture, PNG, "image/png", { commentId: comment.id });
      const key = storageKeyOf(fixture, attachment.id);
      fixture.db.run("DELETE FROM comments WHERE id = ?", [comment.id]);
      expect(countRows(fixture.db, "SELECT COUNT(*) AS n FROM blob_deletions")).toBe(1);
      await fixture.service.drainBlobDeletions();
      expect(await fixture.blobs.stat(key)).toBeNull();
    });
  });

  test("a failed deletion stays queued with its attempt recorded", async () => {
    await withAttachmentService(async (fixture) => {
      const attachment = await uploadBytes(fixture, PNG, "image/png", { itemId: fixture.itemId });
      await fixture.service.deleteAttachment(fixture.actor, attachment.id);
      // Simulate a backend that refuses to delete: the key must be re-queued
      // and the failure recorded, never silently dropped.
      fixture.db.run("INSERT INTO blob_deletions (storage_key, enqueued_at) VALUES (?, ?)", ["attachments/zz/ghost", "2026-01-01T00:00:00.000Z"]);
      const failing = new WorkboardService(fixture.db, undefined, undefined, { blobs: refusingBlobStore() });
      const result = await failing.drainBlobDeletions();
      expect(result.failed).toBe(1);
      const row = fixture.db.query("SELECT attempts, last_error FROM blob_deletions WHERE storage_key = ?").get("attachments/zz/ghost") as {
        attempts: number;
        last_error: string | null;
      };
      expect(row.attempts).toBe(1);
      expect(row.last_error).toContain("backend unavailable");
    });
  });

  test("an abandoned pending row is swept, and its bytes are reclaimed", async () => {
    await withAttachmentService(async (fixture) => {
      // Stand exactly where an interrupted upload leaves the board: a reserved
      // row whose bytes did land, but whose commit never ran.
      const key = "attachments/ee/abandoned";
      await fixture.blobs.put(key, new Blob([PNG]).stream(), { ifAbsent: true });
      fixture.db.run(
        "INSERT INTO attachments (item_id, storage_key, filename, media_type, state, created_by, created_at) VALUES (?, ?, ?, ?, 'pending', ?, ?)",
        [fixture.itemId, key, "abandoned.png", "image/png", fixture.actor.participantId, "2020-01-01T00:00:00.000Z"],
      );
      expect(fixture.service.listItemAttachments(fixture.actor, fixture.itemId)).toEqual([]);

      const swept = await fixture.service.sweepPendingAttachments({ graceMs: 1000 });
      expect(swept.removed).toBe(1);
      expect(await fixture.blobs.stat(key)).toBeNull();
      expect(countRows(fixture.db, "SELECT COUNT(*) AS n FROM attachments")).toBe(0);
    });
  });

  test("a fresh pending row survives a sweep, so an in-flight upload is safe", async () => {
    await withAttachmentService(async (fixture) => {
      fixture.db.run(
        "INSERT INTO attachments (item_id, storage_key, filename, media_type, state, created_by, created_at) VALUES (?, ?, ?, ?, 'pending', ?, ?)",
        [fixture.itemId, "attachments/ff/active", "active.png", "image/png", fixture.actor.participantId, new Date().toISOString()],
      );
      const swept = await fixture.service.sweepPendingAttachments({ graceMs: 60 * 60 * 1000 });
      expect(swept.removed).toBe(0);
      expect(countRows(fixture.db, "SELECT COUNT(*) AS n FROM attachments")).toBe(1);
    });
  });
});

describe("board without storage configured", () => {
  test("refuses attachment work with a clear conflict instead of pretending", async () => {
    const dir = mkdtempSync(join(tmpdir(), "wb-noblob-"));
    const db = initializeDatabase(dir);
    try {
      const service = new WorkboardService(db);
      const boss: Actor = { participantId: 0, name: "bootstrap", kind: "human" };
      const alice = service.createParticipant(boss, { name: "alice", kind: "human" });
      const actor: Actor = { participantId: alice.id, name: "alice", kind: "human" };
      const itemId = service.createItem(actor, { title: "t" }).item.id;
      await expectRejects(service.uploadAttachment(actor, {
          itemId,
          declaredMediaType: "image/png",
          filename: "a.png",
          body: bodyFor(PNG),
        }), /No attachment storage is configured/);
      // A board with no backend has nothing to drain, and says so quietly.
      expect(await service.drainBlobDeletions()).toEqual({ deleted: 0, failed: 0 });
    } finally {
      db.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
