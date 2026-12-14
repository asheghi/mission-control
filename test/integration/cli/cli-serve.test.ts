// Task 11 black-box tests: the serve command runs as a real subprocess
// (bun run src/entry.ts …); its banner, session token, and health are checked.
import { describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runCliInDir } from "../../helpers/cli/runCliInDir";
import { readServeStderr } from "../../helpers/cli/readServeStderr";

const ENTRY = join(import.meta.dir, "../../../src/entry.ts");

describe("CLI serve", () => {
  test("serve prints a token-carrying fragment link; --hide-token suppresses it", async () => {
    const dataDir = mkdtempSync(join(tmpdir(), "wb-cli-"));
    try {
      await runCliInDir(dataDir, ["init"]);
      // A placeholder credential for the URL shape only; authentication with
      // this literal value is not exercised in this test.
      const placeholderToken = "wb_" + "A".repeat(43);
      const envProc = Bun.spawn(
        [process.execPath, "run", ENTRY, "--data", dataDir, "serve", "--port", "0"],
        { stdout: "pipe", stderr: "pipe", env: { ...process.env, WORKBOARD_TOKEN: placeholderToken } },
      );
      const envStderr = await readServeStderr(envProc);
      expect(envStderr).toContain("#token=");
      envProc.kill("SIGTERM");
      await envProc.exited;

      const flagProc = Bun.spawn(
        [process.execPath, "run", ENTRY, "--data", dataDir, "serve", "--port", "0", "--hide-token"],
        { stdout: "pipe", stderr: "pipe", env: { ...process.env, WORKBOARD_TOKEN: placeholderToken } },
      );
      const hiddenStderr = await readServeStderr(flagProc);
      expect(hiddenStderr).toContain("Web:");
      expect(hiddenStderr).not.toContain("#token=");
      flagProc.kill("SIGTERM");
      await flagProc.exited;

      // Plain serve mints its own session credential for the default human
      // participant, so the link just works. The token itself is never
      // asserted on here (only its shape marker in the URL fragment).
      const plainProc = Bun.spawn(
        [process.execPath, "run", ENTRY, "--data", dataDir, "serve", "--port", "0"],
        { stdout: "pipe", stderr: "pipe" },
      );
      const plainStderr = await readServeStderr(plainProc);
      expect(plainStderr).toContain("Web UI:");
      expect(plainStderr).toMatch(/#token=wb_[A-Za-z0-9_-]{43}(?![A-Za-z0-9_-])/);
      plainProc.kill("SIGTERM");
      await plainProc.exited;
    } finally {
      rmSync(dataDir, { recursive: true, force: true });
    }
  }, 30_000);

  test("serve revokes its self-issued session token on shutdown", async () => {
    const dataDir = mkdtempSync(join(tmpdir(), "wb-cli-"));
    try {
      await runCliInDir(dataDir, ["init"]);
      const proc = Bun.spawn(
        [process.execPath, "run", ENTRY, "--data", dataDir, "serve", "--port", "0"],
        { stdout: "pipe", stderr: "pipe" },
      );
      const banner = await readServeStderr(proc);
      const match = /listening on http:\/\/127\.0\.0\.1:(\d+)/.exec(banner);
      if (match === null) throw new Error(`no port in banner: ${banner}`);
      const url = `http://127.0.0.1:${match[1]}`;
      // The credential stays in a code variable; it is never printed here.
      const fragmentMatch = /#token=([A-Za-z0-9_-]+)/.exec(banner);
      if (fragmentMatch === null) throw new Error("no token fragment in banner");
      const sessionToken = fragmentMatch[1];

      const whileUp = await fetch(`${url}/api/labels`, { headers: { Authorization: `Bearer ${sessionToken}` } });
      expect(whileUp.status).toBe(200);

      proc.kill("SIGTERM");
      await proc.exited;
      // Direct DB check: the session token must be revoked after shutdown.
      const { Database } = await import("bun:sqlite");
      const db = new Database(join(dataDir, "workboard.sqlite"), { readonly: true });
      try {
        const rows = db.query("SELECT revoked_at FROM api_tokens WHERE name = 'serve-session'").all() as { revoked_at: string | null }[];
        expect(rows).toHaveLength(1);
        expect(rows[0]?.revoked_at).not.toBeNull();
      } finally {
        db.close();
      }
    } finally {
      rmSync(dataDir, { recursive: true, force: true });
    }
  }, 20_000);


  test("serve exposes REST and MCP health, then exits on SIGTERM", async () => {
    const dataDir = mkdtempSync(join(tmpdir(), "wb-cli-"));
    try {
      await runCliInDir(dataDir, ["init"]);
      const proc = Bun.spawn([process.execPath, "run", ENTRY, "--data", dataDir, "serve", "--port", "0"], {
        stdout: "pipe",
        stderr: "pipe",
      });
      // Read stderr incrementally until the listening line appears (the pipe
      // only closes when the process exits, so we must not read to EOF).
      // IMPORTANT: keep exactly one reader.read() in flight; issuing a new
      // read per timeout tick orphans earlier queued reads and the first
      // (only) chunk would resolve into a promise nobody awaits.
      const reader = (proc.stderr as ReadableStream<Uint8Array>).getReader();
      const decoder = new TextDecoder();
      let stderr = "";
      let port: number | null = null;
      let pending = reader.read();
      const deadline = Date.now() + 10_000;
      while (Date.now() < deadline) {
        const result = await Promise.race([
          pending,
          new Promise<"tick">((resolve) => setTimeout(() => resolve("tick"), 100)),
        ]);
        if (result === "tick") continue;
        pending = reader.read();
        if (result.done) break;
        stderr += decoder.decode(result.value, { stream: true });
        const match = /listening on http:\/\/127\.0\.0\.1:(\d+)/.exec(stderr);
        if (match !== null) {
          port = Number(match[1]);
          break;
        }
      }
      if (port === null) {
        proc.kill("SIGKILL");
        throw new Error(`serve never reported a port; stderr so far: ${stderr}`);
      }
      expect(port).toBeGreaterThan(0);

      const health = await fetch(`http://127.0.0.1:${port}/api/health`);
      expect(health.status).toBe(200);
      const mcpProbe = await fetch(`http://127.0.0.1:${port}/mcp`, { method: "GET" });
      expect(mcpProbe.status).toBe(405);

      proc.kill("SIGTERM");
      const code = await proc.exited;
      expect(code).toBe(0);
    } finally {
      rmSync(dataDir, { recursive: true, force: true });
    }
  }, 20_000);

});
