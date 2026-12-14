import { describe, expect, test } from "bun:test";
import { readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { claimRestoreLock } from "../../../src/maintenance/serve-lock/claimRestoreLock";
import { claimServePid } from "../../../src/maintenance/serve-lock/claimServePid";
import { findRestoreHolder } from "../../../src/maintenance/serve-lock/findRestoreHolder";
import { loadFlock } from "../../../src/maintenance/serve-lock/loadFlock";
import { findRunningServePid } from "../../../src/maintenance/serve-lock/findRunningServePid";
import { PID_LOCK_ERROR } from "../../../src/maintenance/serve-lock/PID_LOCK_ERROR";
import { releaseRestoreLock } from "../../../src/maintenance/serve-lock/releaseRestoreLock";
import { releaseServePid } from "../../../src/maintenance/serve-lock/releaseServePid";
import { restoreLockPath } from "../../../src/maintenance/serve-lock/restoreLockPath";
import { servePidFilePath } from "../../../src/maintenance/serve-lock/servePidFilePath";
import { lockAcknowledgement } from "../../helpers/cli/lockAcknowledgement";
import { makeLockDir } from "../../helpers/cli/makeLockDir";
import { serveLockSource } from "../../helpers/cli/serveLockSource";
import { spawnLockHolder } from "../../helpers/cli/spawnLockHolder";
import { stopLockChild } from "../../helpers/cli/stopLockChild";

interface LockInfoJson {
  readonly kind: string;
  readonly version: number;
  readonly pid: number;
}

for (const kind of ["serve", "restore"] as const) {
  const pathFor = kind === "serve" ? servePidFilePath : restoreLockPath;
  const claim = (dir: string) => kind === "serve" ? claimServePid(dir, process.pid) : claimRestoreLock(dir);
  const discoverName = kind === "serve" ? "findRunningServePid" : "findRestoreHolder";
  const discover = kind === "serve" ? findRunningServePid : findRestoreHolder;
  const release = (dir: string) => kind === "serve" ? releaseServePid(dir, process.pid) : releaseRestoreLock(dir);

  describe(`${kind} OS lock`, () => {
    test("SIGKILL releases ownership and leftover JSON needs no manual cleanup", async () => {
      const dir = makeLockDir();
      const child = spawnLockHolder(dir, kind);
      try {
        expect((await lockAcknowledgement(child)).result).toBeNull();
        expect(discover(dir)).toBe(child.pid);
        expect(claim(dir)).toBe(child.pid);
        const inode = statSync(pathFor(dir)).ino;
        await stopLockChild(child);
        expect((JSON.parse(readFileSync(pathFor(dir), "utf8")) as LockInfoJson).pid).toBe(child.pid);
        expect(discover(dir)).toBeNull();
        expect(claim(dir)).toBeNull();
        expect(statSync(pathFor(dir)).ino).toBe(inode);
        expect(discover(dir)).toBe(process.pid);
        release(dir);
        expect(statSync(pathFor(dir)).ino).toBe(inode);
        expect(discover(dir)).toBeNull();
      } finally {
        await stopLockChild(child);
        release(dir);
        rmSync(dir, { recursive: true, force: true });
      }
    });

    test("competing processes admit exactly one and reject the loser without replacing metadata", async () => {
      const dir = makeLockDir();
      const children = [spawnLockHolder(dir, kind), spawnLockHolder(dir, kind)];
      try {
        const results = await Promise.all(children.map(lockAcknowledgement));
        expect(results.filter((value) => value.result === null)).toHaveLength(1);
        const winner = results.find((value) => value.result === null)!;
        const loser = results.find((value) => value.result !== null)!;
        // The contender may observe the inode before its owner finishes writing
        // JSON. Unknown ownership still fails closed; it must never be admitted.
        expect([winner.pid, PID_LOCK_ERROR]).toContain(loser.result);
        expect(discover(dir)).toBe(winner.pid);
        expect((JSON.parse(readFileSync(pathFor(dir), "utf8")) as LockInfoJson).pid).toBe(winner.pid);
      } finally {
        await Promise.all(children.map(stopLockChild));
        rmSync(dir, { recursive: true, force: true });
      }
    });

    test("unlocked JSON naming a reused live PID is stale; corrupt and dead legacy files recover too", () => {
      const dir = makeLockDir();
      try {
        for (const content of [
          JSON.stringify({ version: 1, kind, pid: process.pid, dataDir: dir, startedAt: 1 }),
          "{interrupted-json", "2147483646\n", "",
        ]) {
          writeFileSync(pathFor(dir), content);
          expect(discover(dir)).toBeNull();
          expect(claim(dir)).toBeNull();
          const info = JSON.parse(readFileSync(pathFor(dir), "utf8")) as LockInfoJson;
          expect(info.kind).toBe(kind);
          expect(info.version).toBe(1);
          expect(info.pid).toBe(process.pid);
          release(dir);
        }
      } finally {
        release(dir);
        rmSync(dir, { recursive: true, force: true });
      }
    });

    test("a live legacy PID is protected until the old-version owner stops", () => {
      const dir = makeLockDir();
      try {
        writeFileSync(pathFor(dir), `${process.pid}\n`);
        expect(discover(dir)).toBe(process.pid);
        expect(claim(dir)).toBe(process.pid);
        expect(readFileSync(pathFor(dir), "utf8")).toBe(`${process.pid}\n`);
      } finally { rmSync(dir, { recursive: true, force: true }); }
    });

    test("corrupt metadata on a locked inode fails closed in another process", async () => {
      const dir = makeLockDir();
      const child = spawnLockHolder(dir, kind);
      try {
        await lockAcknowledgement(child);
        writeFileSync(pathFor(dir), "not-json");
        expect(discover(dir)).toBe(PID_LOCK_ERROR);
        expect(claim(dir)).toBe(PID_LOCK_ERROR);
        await stopLockChild(child);
        expect(claim(dir)).toBeNull();
        release(dir);
      } finally {
        await stopLockChild(child);
        release(dir);
        rmSync(dir, { recursive: true, force: true });
      }
    });

    test("concurrent discovery never creates false claim contention", async () => {
      const dir = makeLockDir();
      // Persistent idle inode: metadata is not evidence of ownership.
      expect(claim(dir)).toBeNull();
      release(dir);
      const script = `
        import { ${discoverName} as discover } from ${JSON.stringify(serveLockSource(discoverName))};
        console.log(JSON.stringify({ result: null, pid: process.pid }));
        for (let i = 0; i < 20000; i++) discover(${JSON.stringify(dir)});
      `;
      const child = Bun.spawn([process.execPath, "-e", script], { stdin: "pipe", stdout: "pipe", stderr: "pipe" });
      try {
        await lockAcknowledgement(child);
        for (let i = 0; i < 2000; i++) {
          expect(claim(dir)).toBeNull();
          release(dir);
        }
        expect(await child.exited).toBe(0);
      } finally {
        await stopLockChild(child);
        release(dir);
        rmSync(dir, { recursive: true, force: true });
      }
    });

    test("a suspended gate holder times out instead of hanging claims and discovery", async () => {
      const dir = makeLockDir();
      expect(claim(dir)).toBeNull();
      release(dir);
      const script = `
        import { dlopen, FFIType } from "bun:ffi";
        import { openSync, constants } from "node:fs";
        import { loadFlock } from ${JSON.stringify(serveLockSource("loadFlock"))};
        const flock = loadFlock((library) => dlopen(library, {
          flock: { args: [FFIType.i32, FFIType.i32], returns: FFIType.i32 },
        }).symbols.flock);
        const fd = openSync(${JSON.stringify(`${pathFor(dir)}.gate`)}, constants.O_RDWR);
        if (flock(fd, 2 | 4) !== 0) throw new Error("cannot hold test gate");
        console.log(JSON.stringify({ result: null, pid: process.pid }));
        await Bun.stdin.text();
      `;
      const child = Bun.spawn([process.execPath, "-e", script], { stdin: "pipe", stdout: "pipe", stderr: "pipe" });
      try {
        expect((await lockAcknowledgement(child)).result).toBeNull();
        child.kill("SIGSTOP");
        for (const operation of [claim, discover]) {
          const started = performance.now();
          expect(operation(dir)).toBe(PID_LOCK_ERROR);
          expect(performance.now() - started).toBeLessThan(2_500);
        }
        await stopLockChild(child);
        expect(claim(dir)).toBeNull();
        release(dir);
        expect(discover(dir)).toBeNull();
      } finally {
        await stopLockChild(child);
        release(dir);
        rmSync(dir, { recursive: true, force: true });
      }
    }, 10_000);

    test("symlinked directory aliases share ownership and release the same lock", () => {
      const dir = makeLockDir();
      const parent = makeLockDir();
      const alias = join(parent, "board");
      try {
        symlinkSync(dir, alias);
        expect(claim(dir)).toBeNull();
        expect(claim(alias)).toBe(process.pid);
        release(alias);
        expect(discover(dir)).toBeNull();
        expect(claim(dir)).toBeNull();
      } finally {
        release(dir);
        rmSync(parent, { recursive: true, force: true });
        rmSync(dir, { recursive: true, force: true });
      }
    });
  });
}

test("Linux libc loading falls back to the musl soname", () => {
  if (process.platform !== "linux") return;
  const libraries: string[] = [];
  const implementation = () => 0;
  expect(loadFlock((library) => {
    libraries.push(library);
    if (library === "libc.so.6") throw new Error("not installed");
    return implementation;
  })).toBe(implementation);
  expect(libraries).toEqual(["libc.so.6", "libc.so"]);
  const runtimeLibraries: string[] = [];
  expect(loadFlock((library) => {
    runtimeLibraries.push(library);
    if (!library.startsWith("/lib/ld-musl-")) throw new Error("not installed");
    return implementation;
  })).toBe(implementation);
  expect(runtimeLibraries).toHaveLength(3);
  expect(runtimeLibraries[2]).toMatch(/^\/lib\/ld-musl-.+\.so\.1$/);
  expect(() => loadFlock(() => { throw new Error("not installed"); })).toThrow("cannot load flock");
});
