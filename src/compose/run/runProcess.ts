import type { ProcessRunner } from "../types";

/** Output beyond this is cut off: an agent's answer is a few KiB of JSON. */
const MAX_OUTPUT_CHARS = 4 * 1024 * 1024;

/**
 * Runs a command with an argv array (no shell, so nothing in a prompt or model
 * name is ever interpreted), a hard timeout, and cancellation when the caller's
 * request goes away.
 */
export const runProcess: ProcessRunner = async (argv, options) => {
  const child = Bun.spawn([...argv], {
    cwd: options.cwd,
    stdin: options.stdin !== undefined ? new Blob([options.stdin]) : "ignore",
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, ...options.env, NO_COLOR: "1" },
  });
  // Set from callbacks, so held in an object the compiler does not narrow.
  const ended = { timedOut: false, aborted: false };
  const timer = setTimeout(() => { ended.timedOut = true; child.kill(); }, options.timeoutMs);
  const onAbort = (): void => { ended.aborted = true; child.kill(); };
  options.signal?.addEventListener("abort", onAbort, { once: true });
  if (options.signal?.aborted === true) onAbort();
  try {
    const [stdout, stderr, exitCode] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
      child.exited,
    ]);
    return {
      exitCode: ended.timedOut || ended.aborted ? null : exitCode,
      stdout: stdout.slice(0, MAX_OUTPUT_CHARS),
      stderr: stderr.slice(-MAX_OUTPUT_CHARS),
      timedOut: ended.timedOut,
      aborted: ended.aborted,
    };
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", onAbort);
  }
};
