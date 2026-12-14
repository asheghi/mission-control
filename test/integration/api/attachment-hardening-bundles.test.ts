// Regression tests for defects found by adversarial review.
//
// Each case reproduces a specific failure that shipped once: a bundle that could
// publish arbitrary files, a backup whose manifest described a different moment
// than its database, a restore that kept corrupt bytes, an upload cap that was
// documented but not enforced, a maintenance pass that deleted a live upload,
// and a deletion queue that stranded objects. They are grouped here so the
// reason each assertion exists is legible next to the others.
import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { FilesystemBlobStore } from "../../../src/storage/fs/FilesystemBlobStore";
import { BUNDLE_BLOB_DIRECTORY } from "../../../src/maintenance/bundle/BUNDLE_BLOB_DIRECTORY";
import { BUNDLE_MANIFEST_NAME } from "../../../src/maintenance/bundle/BUNDLE_MANIFEST_NAME";
import { createBundle } from "../../../src/maintenance/bundle/createBundle";
import { readBundleManifest } from "../../../src/maintenance/bundle/readBundleManifest";
import { restoreBundleBlobs } from "../../../src/maintenance/bundle/restoreBundleBlobs";
import { verifyBundle } from "../../../src/maintenance/bundle/verifyBundle";
import { makeBoard } from "../../helpers/attachments/makeBoard";
import { disposeBoard } from "../../helpers/attachments/disposeBoard";
import { uploadToBoard } from "../../helpers/attachments/uploadToBoard";
import { media } from "../../helpers/attachments/mediaFixtures";
import { expectRejects } from "../../helpers/expectRejects";

const { PNG } = media;

describe("bundle integrity", () => {
  test("a symlinked payload is refused, not followed", async () => {
    const fixture = makeBoard();
    const bundle = join(fixture.dir, "b.bin");
    try {
      await uploadToBoard(fixture, PNG);
      await createBundle({ dataDir: fixture.dir, db: fixture.db, blobs: fixture.blobs, outputPath: bundle, now: new Date() });

      // An attacker-supplied bundle points a payload at a file outside it and
      // supplies a manifest whose size and hash match that file.
      const secret = join(fixture.dir, "SECRET.txt");
      writeFileSync(secret, "TOP_SECRET_CONTENTS\n");
      const secretBytes = readFileSync(secret);
      const digest = new Bun.CryptoHasher("sha256").update(secretBytes).digest("hex");
      const blobDir = join(bundle, BUNDLE_BLOB_DIRECTORY);
      const name = readdirSync(blobDir)[0] as string;
      rmSync(join(blobDir, name));
      symlinkSync(secret, join(blobDir, name));
      const manifest = readBundleManifest(bundle);
      writeFileSync(
        join(bundle, BUNDLE_MANIFEST_NAME),
        JSON.stringify({
          ...manifest,
          totalBytes: secretBytes.byteLength,
          entries: manifest.entries.map((entry) => ({ ...entry, sizeBytes: secretBytes.byteLength, sha256: digest })),
        }),
      );

      const verdict = verifyBundle(bundle);
      expect(verdict.ok).toBe(false);
      expect(verdict.problems.join(" ")).toContain("symbolic link");

      // And restore must not write the disclosed bytes anywhere.
      const target = mkdtempSync(join(tmpdir(), "wb-reg-restore-"));
      try {
        const store = new FilesystemBlobStore({ directory: join(target, "blobs") });
        await expectRejects(restoreBundleBlobs({ bundlePath: bundle, blobs: store }), /damaged bundle/);
        const keys: string[] = [];
        for await (const key of store.listKeys()) keys.push(key);
        expect(keys).toEqual([]);
      } finally {
        rmSync(target, { recursive: true, force: true });
      }
    } finally {
      disposeBoard(fixture);
    }
  });

  test("a manifest that disagrees with the bundled database is reported", async () => {
    const fixture = makeBoard();
    const bundle = join(fixture.dir, "b.bin");
    try {
      await uploadToBoard(fixture, PNG);
      await createBundle({ dataDir: fixture.dir, db: fixture.db, blobs: fixture.blobs, outputPath: bundle, now: new Date() });

      // A database row with no manifest entry: verifying blobs alone would pass
      // this and restore a row whose bytes were never bundled.
      const manifest = readBundleManifest(bundle);
      writeFileSync(
        join(bundle, BUNDLE_MANIFEST_NAME),
        JSON.stringify({ ...manifest, entries: [], attachmentCount: 0, totalBytes: 0 }),
      );
      const verdict = verifyBundle(bundle);
      expect(verdict.ok).toBe(false);
      expect(verdict.problems.join(" ")).toContain("absent from the manifest");
    } finally {
      disposeBoard(fixture);
    }
  });

  test("restore replaces an existing object whose bytes are wrong", async () => {
    const fixture = makeBoard();
    const bundle = join(fixture.dir, "b.bin");
    try {
      await uploadToBoard(fixture, PNG);
      await createBundle({ dataDir: fixture.dir, db: fixture.db, blobs: fixture.blobs, outputPath: bundle, now: new Date() });
      const key = readBundleManifest(bundle).entries[0]?.storageKey as string;

      const target = mkdtempSync(join(tmpdir(), "wb-reg-restore-"));
      try {
        const store = new FilesystemBlobStore({ directory: join(target, "blobs") });
        const path = join(target, "blobs", key);
        mkdirSync(dirname(path), { recursive: true });
        // Same length, different bytes: existence alone would skip this.
        writeFileSync(path, Buffer.alloc(PNG.byteLength, 0x45));

        const result = await restoreBundleBlobs({ bundlePath: bundle, blobs: store });
        expect(result.restored).toBe(1);
        expect(result.skipped).toBe(0);
        const opened = await store.open(key);
        const bytes = new Uint8Array(await new Response(opened?.body).arrayBuffer());
        expect(Buffer.compare(Buffer.from(bytes), PNG)).toBe(0);
      } finally {
        rmSync(target, { recursive: true, force: true });
      }
    } finally {
      disposeBoard(fixture);
    }
  });

  test("an extra nested file sharing a listed basename is detected", async () => {
    const fixture = makeBoard();
    const bundle = join(fixture.dir, "b.bin");
    try {
      await uploadToBoard(fixture, PNG);
      await createBundle({ dataDir: fixture.dir, db: fixture.db, blobs: fixture.blobs, outputPath: bundle, now: new Date() });
      const blobDir = join(bundle, BUNDLE_BLOB_DIRECTORY);
      const listed = readdirSync(blobDir)[0] as string;
      // A file under a subdirectory with the same leaf name: comparing basenames
      // would treat this as listed.
      mkdirSync(join(blobDir, "nested"), { recursive: true });
      writeFileSync(join(blobDir, "nested", listed), "extra");
      expect(verifyBundle(bundle).problems.join(" ")).toContain("unlisted blob");
    } finally {
      disposeBoard(fixture);
    }
  });
});

describe("third review round", () => {
  test("a payload and manifest altered together still fail verification", async () => {
    const fixture = makeBoard();
    const bundle = join(fixture.dir, "b.bin");
    try {
      await uploadToBoard(fixture, PNG);
      await createBundle({ dataDir: fixture.dir, db: fixture.db, blobs: fixture.blobs, outputPath: bundle, now: new Date() });

      // Replace the payload AND rewrite the manifest to match it. The payload
      // now agrees with the manifest, so only a check against the bundled
      // database catches this — and the database is what a restore writes into
      // the board, so a mismatch there means the restored row would record a
      // hash its own bytes do not have.
      const blobDir = join(bundle, BUNDLE_BLOB_DIRECTORY);
      const name = readdirSync(blobDir)[0] as string;
      const replaced = Buffer.alloc(PNG.byteLength, 0x5a);
      writeFileSync(join(blobDir, name), replaced);
      const digest = new Bun.CryptoHasher("sha256").update(replaced).digest("hex");
      const manifest = readBundleManifest(bundle);
      writeFileSync(
        join(bundle, BUNDLE_MANIFEST_NAME),
        JSON.stringify({
          ...manifest,
          entries: manifest.entries.map((entry) => ({ ...entry, sha256: digest })),
        }),
      );

      const verdict = verifyBundle(bundle);
      expect(verdict.ok).toBe(false);
      expect(verdict.problems.join(" ")).toContain("disagrees with the database");
    } finally {
      disposeBoard(fixture);
    }
  });

  test("a manifest whose size disagrees with the database is refused", async () => {
    const fixture = makeBoard();
    const bundle = join(fixture.dir, "b.bin");
    try {
      await uploadToBoard(fixture, PNG);
      await createBundle({ dataDir: fixture.dir, db: fixture.db, blobs: fixture.blobs, outputPath: bundle, now: new Date() });
      const manifest = readBundleManifest(bundle);
      writeFileSync(
        join(bundle, BUNDLE_MANIFEST_NAME),
        JSON.stringify({
          ...manifest,
          entries: manifest.entries.map((entry) => ({ ...entry, sizeBytes: entry.sizeBytes + 1 })),
        }),
      );
      const verdict = verifyBundle(bundle);
      expect(verdict.ok).toBe(false);
      expect(verdict.problems.join(" ")).toMatch(/bytes, (the database records|expected)/);
    } finally {
      disposeBoard(fixture);
    }
  });
});
