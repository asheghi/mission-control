// Regression tests for defects found by adversarial review.
//
// Each case reproduces a specific failure that shipped once: a bundle that could
// publish arbitrary files, a backup whose manifest described a different moment
// than its database, a restore that kept corrupt bytes, an upload cap that was
// documented but not enforced, a maintenance pass that deleted a live upload,
// and a deletion queue that stranded objects. They are grouped here so the
// reason each assertion exists is legible next to the others.
import { describe, expect, test } from "bun:test";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { FilesystemBlobStore } from "../../../src/storage/fs/FilesystemBlobStore";
import { streamBody } from "../../../src/api/response/streamBody";
import { MAX_UPLOAD_BYTES } from "../../../src/app/attachment-policy/MAX_UPLOAD_BYTES";
import { ATTACHMENT_MAX_BYTES } from "../../../src/domain/attachments/ATTACHMENT_MAX_BYTES";
import { sanitizeFilename } from "../../../src/domain/attachments/sanitizeFilename";
import { makeBoard } from "../../helpers/attachments/makeBoard";
import { disposeBoard } from "../../helpers/attachments/disposeBoard";
import { media } from "../../helpers/attachments/mediaFixtures";
import { expectRejects } from "../../helpers/expectRejects";

const { PNG } = media;

describe("per-kind upload caps", () => {
  test("an image over 20 MiB is refused even under the global ceiling", async () => {
    const fixture = makeBoard();
    try {
      const size = ATTACHMENT_MAX_BYTES.image + 1024 * 1024;
      const body = new Uint8Array(size);
      body.set(PNG.subarray(0, 64), 0);
      // Declared length, so it is refused before streaming.
      const request = new Request("http://localhost/upload", {
        method: "POST",
        headers: { "content-length": String(size) },
        body: new Blob([body]).stream(),
      });
      const failure = await fixture.service
        .uploadAttachment(fixture.actor, {
          itemId: fixture.itemId,
          declaredMediaType: "image/png",
          filename: "big.png",
          body: streamBody(request, MAX_UPLOAD_BYTES, 64),
        })
        .then(() => null)
        .catch((error: unknown) => error);
      expect((failure as { code?: string } | null)?.code).toBe("PAYLOAD_TOO_LARGE");
      expect((failure as Error).message).toContain("20 MiB");
      expect((fixture.db.query("SELECT COUNT(*) AS n FROM attachments").get() as { n: number }).n).toBe(0);
    } finally {
      disposeBoard(fixture);
    }
  });

  test("a client that hides its length is stopped mid-stream", async () => {
    const fixture = makeBoard();
    try {
      // No content-length: the cap must be enforced on the bytes that arrive.
      const size = ATTACHMENT_MAX_BYTES.image + 1024 * 1024;
      let sent = 0;
      const stream = new ReadableStream<Uint8Array>({
        pull(controller) {
          if (sent === 0) {
            controller.enqueue(PNG.subarray(0, 64));
            sent += 64;
            return;
          }
          if (sent >= size) {
            controller.close();
            return;
          }
          controller.enqueue(new Uint8Array(1024 * 1024));
          sent += 1024 * 1024;
        },
      });
      const request = new Request("http://localhost/upload", { method: "POST", body: stream, duplex: "half" });
      expect(request.headers.get("content-length")).toBeNull();

      const failure = await fixture.service
        .uploadAttachment(fixture.actor, {
          itemId: fixture.itemId,
          declaredMediaType: "image/png",
          filename: "big.png",
          body: streamBody(request, MAX_UPLOAD_BYTES, 64),
        })
        .then(() => null)
        .catch((error: unknown) => error);
      expect((failure as { code?: string } | null)?.code).toBe("PAYLOAD_TOO_LARGE");

      // Nothing may be left behind by a refused upload.
      expect((fixture.db.query("SELECT COUNT(*) AS n FROM attachments").get() as { n: number }).n).toBe(0);
      const keys: string[] = [];
      for await (const key of fixture.blobs.listKeys()) keys.push(key);
      expect(keys).toEqual([]);
    } finally {
      disposeBoard(fixture);
    }
  });

  test("a video may exceed the image cap", async () => {
    const fixture = makeBoard();
    try {
      // Just over the image cap but far under the video cap, with a WebM header.
      const body = new Uint8Array(ATTACHMENT_MAX_BYTES.image + 1024);
      body.set([0x1a, 0x45, 0xdf, 0xa3], 0);
      body.set([0x42, 0x82, 0x84], 4);
      body.set(new TextEncoder().encode("webm"), 7);
      const request = new Request("http://localhost/upload", {
        method: "POST",
        headers: { "content-length": String(body.byteLength) },
        body: new Blob([body]).stream(),
      });
      const attachment = await fixture.service.uploadAttachment(fixture.actor, {
        itemId: fixture.itemId,
        declaredMediaType: "video/webm",
        filename: "clip.webm",
        body: streamBody(request, MAX_UPLOAD_BYTES, 64),
      });
      expect(attachment.kind).toBe("video");
      expect(attachment.sizeBytes).toBe(body.byteLength);
    } finally {
      disposeBoard(fixture);
    }
  });
});

describe("storage backend guarantees", () => {
  test("ifAbsent admits exactly one concurrent writer", async () => {
    const dir = mkdtempSync(join(tmpdir(), "wb-reg-atomic-"));
    try {
      const store = new FilesystemBlobStore({ directory: dir });
      // Checking existence and then renaming lets both writers believe they won.
      const results = await Promise.allSettled([
        store.put("attachments/aa/key", new Blob([new Uint8Array([1, 1, 1])]).stream(), { ifAbsent: true }),
        store.put("attachments/aa/key", new Blob([new Uint8Array([2, 2, 2])]).stream(), { ifAbsent: true }),
      ]);
      const fulfilled = results.filter((result) => result.status === "fulfilled");
      expect(fulfilled).toHaveLength(1);
      const rejected = results.find((result) => result.status === "rejected") as PromiseRejectedResult;
      expect((rejected.reason as { code?: string }).code).toBe("ALREADY_EXISTS");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("a blob key cannot escape the storage directory", async () => {
    const dir = mkdtempSync(join(tmpdir(), "wb-reg-escape-"));
    try {
      const store = new FilesystemBlobStore({ directory: dir });
      // Keys that would leave the root, or that a shell or URL could misread.
      for (const key of ["../escape", "a/../../b", "/abs", "a b", "..", "....//x"]) {
        await expectRejects(store.put(key, new Blob(["x"]).stream()));
      }
      // A `.` segment is not an escape: it resolves to the same directory, so it
      // is allowed. What matters is that nothing lands outside the root.
      await store.put("a/./b", new Blob(["x"]).stream());
      const written = readdirSync(dir, { recursive: true }).map(String);
      expect(written.some((entry) => entry.includes(".."))).toBe(false);
      expect(await store.stat("a/b")).toEqual({ size: 1 });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("filenames", () => {
  test("a lone surrogate is normalized so the content route cannot fail", () => {
    // JSON and MCP both accept this, but `encodeURIComponent` throws on it —
    // which would make one attachment's content permanently return 500.
    const sanitized = sanitizeFilename("bad-\ud800.png");
    expect(() => encodeURIComponent(sanitized)).not.toThrow();
    expect(sanitized).toContain("\uFFFD");
    // A well-formed pair must survive untouched.
    expect(sanitizeFilename("emoji-\ud83d\ude00.png")).toBe("emoji-\ud83d\ude00.png");
  });
});
