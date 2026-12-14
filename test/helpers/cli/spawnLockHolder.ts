import { serveLockSource } from "./serveLockSource";

// Hold ownership until the parent closes stdin or kills us. No timing-based
// sleeps: reading the acknowledgement proves the child's lock is established.
export function spawnLockHolder(dir: string, kind: "serve" | "restore") {
  const claimName = kind === "serve" ? "claimServePid" : "claimRestoreLock";
  const script = `
    import { ${claimName} } from ${JSON.stringify(serveLockSource(claimName))};
    const result = ${claimName}(${JSON.stringify(dir)}${kind === "serve" ? ", process.pid" : ""});
    console.log(JSON.stringify({ result, pid: process.pid }));
    await Bun.stdin.text();
  `;
  return Bun.spawn([process.execPath, "-e", script], { stdin: "pipe", stdout: "pipe", stderr: "pipe" });
}

export type LockChild = ReturnType<typeof spawnLockHolder>;
