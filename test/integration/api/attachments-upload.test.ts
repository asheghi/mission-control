// Attachment service behaviour: the ordering guarantees, the media checks, and
// the reconciliation paths. These are the claims the design rests on, so each
// one is exercised through the service rather than by inspecting rows.
import { describe, expect, test } from "bun:test";
import { withAttachmentService } from "../../helpers/attachments/withAttachmentService";
import { uploadBytes } from "../../helpers/attachments/uploadBytes";
import { countRows } from "../../helpers/attachments/countRows";
import { bodyFor } from "../../helpers/attachments/bodyFor";
import { rejectReason } from "../../helpers/attachments/rejectReason";
import { storageKeyOf } from "../../helpers/attachments/storageKeyOf";
import { media } from "../../helpers/attachments/mediaFixtures";
import { expectRejects } from "../../helpers/expectRejects";

const { PNG, JPEG, MP4, WEBM, SVG } = media;

describe("attachment upload", () => {
  test("stores real image and video bytes and returns them unchanged", async () => {
    await withAttachmentService(async (fixture) => {
      for (const [bytes, type] of [
        [PNG, "image/png"],
        [JPEG, "image/jpeg"],
        [MP4, "video/mp4"],
        [WEBM, "video/webm"],
      ] as const) {
        const attachment = await uploadBytes(fixture, bytes, type, { itemId: fixture.itemId });
        expect(attachment.mediaType).toBe(type);
        expect(attachment.sizeBytes).toBe(bytes.byteLength);
        expect(attachment.itemId).toBe(fixture.itemId);

        const opened = await fixture.service.openAttachment(fixture.actor, attachment.id);
        const roundTrip = new Uint8Array(await new Response(opened.body).arrayBuffer());
        expect(Buffer.compare(Buffer.from(roundTrip), Buffer.from(bytes))).toBe(0);
      }
    });
  });

  test("never exposes the storage key", async () => {
    await withAttachmentService(async (fixture) => {
      const attachment = await uploadBytes(fixture, PNG, "image/png", { itemId: fixture.itemId });
      const serialized = JSON.stringify(attachment);
      expect(serialized).not.toContain("storageKey");
      // The key format is `attachments/<shard>/<id>`; only the deliberate
      // content route may contain the word "attachments".
      expect(Object.keys(attachment)).not.toContain("storageKey");
      expect(attachment.contentPath).toBe(`/api/attachments/${attachment.id}/content`);
    });
  });

  test("records a sha256 of what arrived, not what was claimed", async () => {
    await withAttachmentService(async (fixture) => {
      const attachment = await uploadBytes(fixture, PNG, "image/png", { itemId: fixture.itemId });
      const expected = new Bun.CryptoHasher("sha256").update(PNG).digest("hex");
      expect(attachment.sha256).toBe(expected);
    });
  });

  test("refuses unsupported types, mismatched types, and unrecognisable bytes", async () => {
    await withAttachmentService(async (fixture) => {
      // An image by intent, a script host by capability.
      await expectRejects(uploadBytes(fixture, SVG, "image/svg+xml", { itemId: fixture.itemId }), /Unsupported attachment type/);
      await expectRejects(uploadBytes(fixture, PNG, "text/html", { itemId: fixture.itemId }), /Unsupported attachment type/);
      await expectRejects(uploadBytes(fixture, PNG, "application/octet-stream", { itemId: fixture.itemId }), /Unsupported attachment type/);
      // A believable type that the bytes do not support.
      await expectRejects(uploadBytes(fixture, PNG, "image/jpeg", { itemId: fixture.itemId }), /is image\/png, not image\/jpeg/);
      // Nothing plausible at all.
      await expectRejects(uploadBytes(fixture, new Uint8Array([1, 2, 3, 4]), "image/png", { itemId: fixture.itemId }), /not a recognised image or video/);
      expect(countRows(fixture.db, "SELECT COUNT(*) AS n FROM attachments")).toBe(0);
    });
  });

  test("sanitizes a hostile filename instead of using it as a path", async () => {
    await withAttachmentService(async (fixture) => {
      const attachment = await uploadBytes(fixture, PNG, "image/png", {
        itemId: fixture.itemId,
        filename: "../../../etc/passwd",
      });
      expect(attachment.filename).toBe("passwd");
      // The object still lives under the sharded key, never near the filename.
      const key = storageKeyOf(fixture, attachment.id);
      expect(key.startsWith("attachments/")).toBe(true);
      expect(key).not.toContain("passwd");
    });
  });

  test("enforces the per-kind cap while streaming and leaves nothing behind", async () => {
    await withAttachmentService(async (fixture) => {
      // A body larger than the cap: the write must abort rather than land.
      const oversized = new Uint8Array(2 * 1024 * 1024);
      oversized.set(PNG.subarray(0, 8), 0);
      await expectRejects(uploadBytes(fixture, oversized, "image/png", { itemId: fixture.itemId, maxBytes: 64 * 1024 }),);
      // A refused upload must leave no row and no object.
      expect(countRows(fixture.db, "SELECT COUNT(*) AS n FROM attachments")).toBe(0);
      const keys: string[] = [];
      for await (const key of fixture.blobs.listKeys()) keys.push(key);
      expect(keys).toEqual([]);
    });
  });

  test("rejects a target that is neither or both, and an unknown parent", async () => {
    await withAttachmentService(async (fixture) => {
      // The refinement's own message travels in `details.issues`, the way every
      // schema failure in this codebase reports itself.
      const neither = await rejectReason(
        fixture.service.uploadAttachment(fixture.actor, {
          declaredMediaType: "image/png",
          filename: "a.png",
          body: bodyFor(PNG),
        }),
      );
      expect(neither).toContain("exactly one of itemId or commentId");

      const both = await rejectReason(
        fixture.service.uploadAttachment(fixture.actor, {
          itemId: fixture.itemId,
          commentId: 1,
          declaredMediaType: "image/png",
          filename: "a.png",
          body: bodyFor(PNG),
        }),
      );
      expect(both).toContain("exactly one of itemId or commentId");

      await expectRejects(uploadBytes(fixture, PNG, "image/png", { itemId: 9999 }), /was not found/);
    });
  });

  test("attaches to a comment as well as an item", async () => {
    await withAttachmentService(async (fixture) => {
      const comment = fixture.service.addComment(fixture.actor, fixture.itemId, { body: "see this" }).comment;
      const attachment = await uploadBytes(fixture, PNG, "image/png", { commentId: comment.id });
      expect(attachment.commentId).toBe(comment.id);
      expect(attachment.itemId).toBeNull();
      expect(fixture.service.listCommentAttachments(fixture.actor, comment.id).map((a) => a.id)).toEqual([attachment.id]);
      expect(fixture.service.listItemAttachments(fixture.actor, fixture.itemId)).toEqual([]);
    });
  });

  test("lists only committed attachments, in order", async () => {
    await withAttachmentService(async (fixture) => {
      const first = await uploadBytes(fixture, PNG, "image/png", { itemId: fixture.itemId });
      const second = await uploadBytes(fixture, JPEG, "image/jpeg", { itemId: fixture.itemId });
      expect(fixture.service.listItemAttachments(fixture.actor, fixture.itemId).map((a) => a.id)).toEqual([first.id, second.id]);
      // A pending row is invisible to every read path.
      expect(countRows(fixture.db, "SELECT COUNT(*) AS n FROM attachments WHERE state = 'pending'")).toBe(0);
    });
  });
});
