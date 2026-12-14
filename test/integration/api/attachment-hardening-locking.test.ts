// Regression tests for defects found by adversarial review.
//
// Each case reproduces a specific failure that shipped once: a bundle that could
// publish arbitrary files, a backup whose manifest described a different moment
// than its database, a restore that kept corrupt bytes, an upload cap that was
// documented but not enforced, a maintenance pass that deleted a live upload,
// and a deletion queue that stranded objects. They are grouped here so the
// reason each assertion exists is legible next to the others.
import { describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { initializeDatabase } from "../../../src/db/database/initializeDatabase";
import { claimRestoreLock } from "../../../src/maintenance/serve-lock/claimRestoreLock";
import { findRestoreHolder } from "../../../src/maintenance/serve-lock/findRestoreHolder";
import { PID_LOCK_ERROR } from "../../../src/maintenance/serve-lock/PID_LOCK_ERROR";
import { releaseRestoreLock } from "../../../src/maintenance/serve-lock/releaseRestoreLock";
import { restoreLockPath } from "../../../src/maintenance/serve-lock/restoreLockPath";

describe("restore locking", () => {
  test("a live restore holder never expires by age, and a dead one does not block", () => {
    const dir = mkdtempSync(join(tmpdir(), "wb-reg-lock-"));
    try {
      initializeDatabase(dir).close();
      expect(findRestoreHolder(dir)).toBeNull();

      // A live restore can legitimately spend hours copying a remote bundle.
      // Its marker remains authoritative even when its mtime is very old.
      const path = restoreLockPath(dir);
      writeFileSync(path, `${process.pid}\n`);
      const old = new Date("2000-01-01T00:00:00.000Z");
      utimesSync(path, old, old);
      expect(findRestoreHolder(dir)).toBe(process.pid);

      // A lock naming a process that cannot exist is stale, so it is ignored
      // rather than blocking every future serve forever.
      writeFileSync(path, "2147483646\n");
      expect(findRestoreHolder(dir)).toBeNull();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("a permission error probing a PID is treated as a live holder", () => {
    const dir = mkdtempSync(join(tmpdir(), "wb-reg-lock-perm-"));
    const originalKill = process.kill.bind(process);
    try {
      initializeDatabase(dir).close();
      const holder = 424_242;
      writeFileSync(restoreLockPath(dir), `${holder}\n`);
      process.kill = () => {
        throw Object.assign(new Error("not permitted"), { code: "EPERM" });
      };
      expect(findRestoreHolder(dir)).toBe(holder);
    } finally {
      process.kill = originalKill;
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("claiming the lock uses exclusive creation and rejects a second claimant", () => {
    const dir = mkdtempSync(join(tmpdir(), "wb-reg-lock2-"));
    try {
      initializeDatabase(dir).close();
      expect(claimRestoreLock(dir)).toBeNull();
      // Even another caller in this process must not be admitted: process-level
      // idempotence would let two embedded CLI invocations restore concurrently.
      expect(claimRestoreLock(dir)).toBe(process.pid);
      expect(findRestoreHolder(dir)).toBe(process.pid);
      releaseRestoreLock(dir);
      expect(findRestoreHolder(dir)).toBeNull();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("two processes racing to claim admit exactly one", async () => {
    const dir = mkdtempSync(join(tmpdir(), "wb-reg-lock-race-"));
    try {
      initializeDatabase(dir).close();
      const modulePath = join(import.meta.dir, "../../../src/maintenance/serve-lock/claimRestoreLock.ts");
      const script = `
        import { claimRestoreLock } from ${JSON.stringify(modulePath)};
        const result = claimRestoreLock(${JSON.stringify(dir)});
        console.log(String(result));
        await Bun.sleep(500);
      `;
      const children = [
        Bun.spawn([process.execPath, "-e", script], { stdout: "pipe", stderr: "pipe" }),
        Bun.spawn([process.execPath, "-e", script], { stdout: "pipe", stderr: "pipe" }),
      ];
      const outputs = await Promise.all(children.map((child) => new Response(child.stdout).text()));
      await Promise.all(children.map((child) => child.exited));
      const results = outputs.map((text) => text.trim());
      expect(results.filter((value) => value === "null")).toHaveLength(1);
      expect(results.filter((value) => value !== "null")).toHaveLength(1);
      const winnerIndex = results.findIndex((value) => value === "null");
      const loserIndex = winnerIndex === 0 ? 1 : 0;
      const winner = children[winnerIndex];
      if (winner === undefined) throw new Error("the lock race produced no winner");
      expect([winner.pid, PID_LOCK_ERROR]).toContain(Number(results[loserIndex]));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("a dead legacy holder is upgraded under the OS lock without manual removal", () => {
    const dir = mkdtempSync(join(tmpdir(), "wb-reg-lock3-"));
    try {
      initializeDatabase(dir).close();
      const path = restoreLockPath(dir);
      writeFileSync(path, "2147483646\n");
      expect(claimRestoreLock(dir)).toBeNull();
      expect(findRestoreHolder(dir)).toBe(process.pid);
      releaseRestoreLock(dir);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
