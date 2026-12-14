import type { Subprocess } from "bun";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CdpConnection } from "./CdpConnection";
import { CdpPage } from "./CdpPage";
import { findChromium } from "./findChromium";
import type { Browser, BrowserOptions, Page } from "./types";

/** Open a blank tab and attach a flat CDP session to it. */
async function openPage(connection: CdpConnection): Promise<Page> {
  const created = await connection.call("Target.createTarget", { url: "about:blank" });
  const targetId = created.result?.["targetId"] as string;
  const attached = await connection.call("Target.attachToTarget", { targetId, flatten: true });
  const sessionId = attached.result?.["sessionId"] as string;
  return new CdpPage(connection, sessionId, targetId);
}

export async function launchBrowser(options: BrowserOptions = {}): Promise<Browser> {
  const executablePath = options.executablePath ?? findChromium();
  if (executablePath === null) throw new Error("no Chromium binary found");
  const launchTimeoutMs = options.launchTimeoutMs ?? 30_000;
  const profile = mkdtempSync(join(tmpdir(), "workboard-e2e-chrome-"));

  const process: Subprocess = Bun.spawn(
    [
      executablePath,
      "--headless=new",
      "--disable-gpu",
      "--no-sandbox",
      // Containers give /dev/shm a small quota; without this a page that loads a
      // bundle can die with a renderer crash that looks like a test failure.
      "--disable-dev-shm-usage",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
      "--disable-background-networking",
      "--disable-component-update",
      "--disable-sync",
      "--mute-audio",
      // Refuse to resolve anything that is not loopback. The board is the only
      // thing this browser is allowed to talk to, and the app's own test for
      // that (no third-party origins) is then enforced by the network stack
      // rather than only by reading the bundle.
      "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
      "--remote-debugging-port=0",
      `--user-data-dir=${profile}`,
      "about:blank",
    ],
    { stdout: "ignore", stderr: "pipe", stdin: "ignore" },
  );

  const portFile = join(profile, "DevToolsActivePort");
  const deadline = Date.now() + launchTimeoutMs;
  let endpoint = "";
  while (Date.now() < deadline && endpoint === "") {
    if (existsSync(portFile)) {
      const [port, path] = readFileSync(portFile, "utf8").split("\n");
      if (port !== undefined && path !== undefined && port.trim() !== "" && path.trim() !== "") {
        endpoint = `ws://127.0.0.1:${port.trim()}${path.trim()}`;
        break;
      }
    }
    if (process.exitCode !== null) {
      // Bun types the subprocess stream as a union; it is a ReadableStream here.
      const stderr = new TextDecoder().decode(
        await new Response(process.stderr as unknown as ReadableStream<Uint8Array>).arrayBuffer(),
      );
      rmSync(profile, { recursive: true, force: true });
      throw new Error(`the browser exited before it was ready (code ${process.exitCode}):\n${stderr.slice(0, 2000)}`);
    }
    await Bun.sleep(50);
  }
  if (endpoint === "") {
    process.kill("SIGKILL");
    await process.exited;
    rmSync(profile, { recursive: true, force: true });
    throw new Error("the browser never announced its debugging port");
  }

  const connection = await CdpConnection.open(endpoint);
  const version = await connection.call("Browser.getVersion");
  const browser: Browser = {
    version: (version.result?.["product"] as string | undefined) ?? "unknown",
    newPage: () => openPage(connection),
    close: async () => {
      try {
        await connection.call("Browser.close");
      } catch {
        // A browser that already died needs no goodbye.
      }
      connection.dispose();
      process.kill("SIGKILL");
      await process.exited;
      rmSync(profile, { recursive: true, force: true });
    },
  };
  return browser;
}
