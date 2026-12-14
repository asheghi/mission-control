import { describe, expect, test } from "bun:test";
import { readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { findRunningServeInfo } from "../../../src/maintenance/serve-lock/findRunningServeInfo";
import { findRunningServePid } from "../../../src/maintenance/serve-lock/findRunningServePid";
import { restoreLockPath } from "../../../src/maintenance/serve-lock/restoreLockPath";
import { servePidFilePath } from "../../../src/maintenance/serve-lock/servePidFilePath";
import { backupDatabase } from "../../../src/maintenance/backup/backupDatabase";
import { preflightRestore } from "../../../src/maintenance/backup/preflightRestore";
import { initializeDatabase } from "../../../src/db/database/initializeDatabase";
import { lockAcknowledgement } from "../../helpers/cli/lockAcknowledgement";
import { makeLockDir } from "../../helpers/cli/makeLockDir";
import { serveLockSource } from "../../helpers/cli/serveLockSource";
import { spawnLockHolder } from "../../helpers/cli/spawnLockHolder";
import { stopLockChild } from "../../helpers/cli/stopLockChild";

const cliModule = join(import.meta.dir, "../../../src/cli/runCli.ts");
const entry = join(import.meta.dir, "../../../src/entry.ts");

interface LockInfoJson {
  readonly pid: number;
}

describe("serve/restore integration", () => {
  test("restore metadata naming this process does not bypass someone else's OS lock", async () => {
    const dir = makeLockDir();
    const db = initializeDatabase(dir);
    const backup = join(dir, "snapshot.db");
    backupDatabase(db, backup);
    db.close();
    const child = spawnLockHolder(dir, "restore");
    try {
      await lockAcknowledgement(child);
      const info = JSON.parse(readFileSync(restoreLockPath(dir), "utf8")) as LockInfoJson;
      writeFileSync(restoreLockPath(dir), JSON.stringify({ ...info, pid: process.pid }));
      expect(() => preflightRestore(dir, backup, { force: true })).toThrow("another restore");
    } finally {
      await stopLockChild(child);
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("serve refuses a held restore lock before opening the database", async () => {
    const dir = makeLockDir();
    const child = spawnLockHolder(dir, "restore");
    try {
      await lockAcknowledgement(child);
      const serve = Bun.spawn([process.execPath, entry, "--dir", dir, "serve", "--port", "0", "--hide-token"], {
        stdout: "pipe", stderr: "pipe",
      });
      const stderr = await new Response(serve.stderr).text();
      expect(await serve.exited).not.toBe(0);
      expect(stderr).toContain("restore");
      expect(stderr).toContain(String(child.pid));
      expect(findRunningServePid(dir)).toBeNull();
    } finally {
      await stopLockChild(child);
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test("real server publishes actual ephemeral port and restarts after SIGKILL", async () => {
    const dir = makeLockDir();
    const script = `
      import { runCli } from ${JSON.stringify(cliModule)};
      import { findRunningServeInfo } from ${JSON.stringify(serveLockSource("findRunningServeInfo"))};
      const serving = runCli(["--dir", ${JSON.stringify(dir)}, "serve", "--port", "0", "--hide-token"]);
      console.log(JSON.stringify({ result: null, pid: process.pid, info: findRunningServeInfo(${JSON.stringify(dir)}) }));
      process.exitCode = await serving;
    `;
    let child = Bun.spawn([process.execPath, "-e", script], { stdin: "pipe", stdout: "pipe", stderr: "pipe" });
    try {
      await lockAcknowledgement(child);
      const info = findRunningServeInfo(dir);
      expect(info?.pid).toBe(child.pid);
      expect(info?.hostname).toBe("127.0.0.1");
      expect(info?.port).toBeGreaterThan(0);
      expect(info?.appUrl).toBe(`http://127.0.0.1:${info?.port}`);
      expect(info?.startedAt).toBeGreaterThan(0);
      expect(info?.dataDir).toBe(dir);
      expect((await fetch(`${info?.appUrl}/api/health`)).ok).toBe(true);
      const contender = Bun.spawn([process.execPath, entry, "--dir", dir, "serve", "--port", "0", "--hide-token"], {
        stdout: "pipe", stderr: "pipe",
      });
      const refusal = await new Response(contender.stderr).text();
      expect(await contender.exited).not.toBe(0);
      expect(refusal).toContain("another serve");
      const inode = statSync(servePidFilePath(dir)).ino;
      await stopLockChild(child);
      expect(findRunningServeInfo(dir)).toBeNull();
      child = Bun.spawn([process.execPath, "-e", script], { stdin: "pipe", stdout: "pipe", stderr: "pipe" });
      await lockAcknowledgement(child);
      expect(findRunningServeInfo(dir)?.pid).toBe(child.pid);
      expect(statSync(servePidFilePath(dir)).ino).toBe(inode);
      child.kill("SIGTERM");
      expect(await child.exited).toBe(0);
      expect(findRunningServePid(dir)).toBeNull();
      expect(readFileSync(servePidFilePath(dir), "utf8")).toBe("");
    } finally {
      await stopLockChild(child);
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
