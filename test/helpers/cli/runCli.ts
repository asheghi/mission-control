import { join } from "node:path";

const ENTRY = join(import.meta.dir, "../../../src/entry.ts");

export interface RunResult {
  readonly code: number;
  readonly stdout: string;
  readonly stderr: string;
}

/** Run the CLI as a real subprocess (`bun run src/entry.ts …`). */
export async function runCli(args: readonly string[]): Promise<RunResult> {
  const proc = Bun.spawn([process.execPath, "run", ENTRY, ...args], {
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
  ]);
  const code = await proc.exited;
  return { code, stdout, stderr };
}
