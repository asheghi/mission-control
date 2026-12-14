import type { Subprocess } from "bun";
import { e2ePaths } from "./e2ePaths";

export interface BinaryServer {
  readonly baseUrl: string;
  /** The running `serve` process, for tests that signal it themselves. */
  readonly process: Subprocess<"ignore", "pipe", "pipe">;
  kill(): Promise<void>;
}

/**
 * Start the compiled binary serving `<cwd>/wb_data` on a free port and wait for
 * the stderr line that announces its URL.
 */
export async function startBinaryServer(cwd: string): Promise<BinaryServer> {
  // serve --port 0 picks a free port; the stderr line announces the URL.
  const server = Bun.spawn([e2ePaths.binary, "serve", "--dir", "./wb_data", "--port", "0"], {
    cwd,
    stdout: "pipe",
    stderr: "pipe",
    stdin: "ignore",
  });
  const kill = async (): Promise<void> => {
    server.kill("SIGKILL");
    await server.exited;
  };
  const reader = server.stderr.getReader();
  let stderrText = "";
  const deadline = Date.now() + 10_000;
  let baseUrl: string | null = null;
  while (Date.now() < deadline && baseUrl === null) {
    // The timeout sentinel must be distinguishable from a real stream end.
    // Resolving it as `{ done: true }` made the loop treat a slow first
    // chunk as end-of-stream and give up before the server had printed its
    // URL, so this test failed intermittently on a loaded machine.
    const chunk = await Promise.race([
      reader.read(),
      new Promise<{ timedOut: true }>((resolve) => setTimeout(() => resolve({ timedOut: true }), 250)),
    ]);
    if ("value" in chunk && chunk.value !== undefined) stderrText += new TextDecoder().decode(chunk.value);
    const match = /listening on (http:\/\/\S+)/.exec(stderrText);
    if (match?.[1] !== undefined) baseUrl = match[1];
    else if ("done" in chunk && chunk.done) break;
  }
  if (baseUrl === null) {
    await kill();
    throw new Error(`serve never announced its URL: ${stderrText}`);
  }
  return { baseUrl, process: server, kill };
}
