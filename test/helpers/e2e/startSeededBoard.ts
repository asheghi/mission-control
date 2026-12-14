import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { e2eCommand } from "./e2eCommand";
import { e2ePaths } from "./e2ePaths";
import { runE2eCommand } from "./runE2eCommand";

export interface Board {
  readonly baseUrl: string;
  readonly dataDir: string;
  /** A live token for a seeded human participant. */
  readonly token: string;
  /** How the board is being served, for the failure message when it is not. */
  readonly source: string;
  stop(): Promise<void>;
  request<T>(path: string, init?: RequestInit): Promise<T>;
  itemIdByTitle(title: string): Promise<number>;
}

/** Start a seeded board in a throwaway data directory. */
export async function startSeededBoard(): Promise<Board> {
  const dataDir = mkdtempSync(join(tmpdir(), "workboard-e2e-"));
  const source = existsSync(e2ePaths.binary) ? "dist/workboard" : "src/entry.ts";
  const must = (args: readonly string[]): string => {
    const result = runE2eCommand([...args, "--dir", dataDir], dataDir);
    if (result.code !== 0) {
      throw new Error(`workboard ${args.join(" ")} failed (${result.code})\n${result.stderr}`);
    }
    return result.stdout;
  };

  must(["init", "--hide-token"]);
  must(["seed", "--reset"]);
  const token = must(["token", "create", "--participant", "ada", "--name", "e2e"])
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line.startsWith("wb_"));
  if (token === undefined) throw new Error("token create printed no token");

  const server = Bun.spawn(e2eCommand(["serve", "--dir", dataDir, "--port", "0"]), {
    cwd: dataDir,
    stdout: "pipe",
    stderr: "pipe",
    stdin: "ignore",
  });

  // The server's stderr is drained for the whole run, not just until the banner
  // arrives. It carries one line per request, and a pipe nobody reads fills up
  // and then blocks the writer — which stalls the server in the middle of a test
  // and looks exactly like a hang in the page.
  let banner = "";
  const drained = (async () => {
    const reader = server.stderr.getReader();
    for (;;) {
      const chunk = await reader.read();
      if (chunk.value !== undefined) banner += new TextDecoder().decode(chunk.value);
      if (chunk.done) return;
    }
  })();
  let baseUrl: string | null = null;
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline && baseUrl === null) {
    await Bun.sleep(50);
    baseUrl = /listening on (http:\/\/\S+)/.exec(banner)?.[1] ?? null;
  }
  if (baseUrl === null) {
    const stdout = new TextDecoder().decode(await new Response(server.stdout).arrayBuffer());
    server.kill("SIGKILL");
    await server.exited;
    rmSync(dataDir, { recursive: true, force: true });
    throw new Error(
      `the server never announced its URL (exit ${String(server.exitCode)}):\nstderr: ${banner}\nstdout: ${stdout}`,
    );
  }

  const url = baseUrl;
  const request = async <T,>(path: string, init: RequestInit = {}): Promise<T> => {
    // Defaults first, then the caller's headers, so a test can override either.
    const headers = new Headers({ Authorization: `Bearer ${token}`, "Content-Type": "application/json" });
    new Headers(init.headers).forEach((value, key) => {
      headers.set(key, value);
    });
    const response = await fetch(`${url}${path}`, { ...init, headers });
    const payload = (await response.json()) as { data?: T; error?: { message?: string } };
    if (!response.ok) throw new Error(`${path} → ${response.status}: ${payload.error?.message ?? "failed"}`);
    return payload.data as T;
  };
  return {
    baseUrl: url,
    dataDir,
    token,
    source,
    stop: async () => {
      server.kill("SIGTERM");
      await server.exited;
      await drained;
      rmSync(dataDir, { recursive: true, force: true });
    },
    request,
    itemIdByTitle: async (title: string): Promise<number> => {
      // GET /api/items answers `{ data: [items], meta: { nextCursor } }`, so the
      // items are the payload itself.
      const items = await request<{ id: number; title: string }[]>("/api/items?limit=100");
      const found = items.find((item) => item.title === title);
      if (found === undefined) throw new Error(`no seeded item titled "${title}"`);
      return found.id;
    },
  };
}
