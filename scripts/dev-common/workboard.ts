import { spawn } from "node:child_process";
import { BUN } from "./BUN";
import { ENTRY } from "./ENTRY";

/** Run one CLI command against the dev data dir and capture stdout. */
export async function workboard(args: readonly string[]): Promise<string> {
  const child = spawn(BUN, [ENTRY, ...args], { stdio: ["ignore", "pipe", "pipe"] });
  let stdout = "";
  let stderr = "";
  child.stdout.on("data", (chunk: Buffer) => { stdout += chunk.toString(); });
  child.stderr.on("data", (chunk: Buffer) => { stderr += chunk.toString(); });
  const code = await new Promise<number>((settle) => child.on("close", (value) => settle(value ?? 1)));
  if (code !== 0) {
    // stderr from the CLI is a human-readable diagnostic; the token is only ever
    // read from stdout of `token create`, so echoing this cannot leak it.
    throw new Error(`workboard ${args.join(" ")} failed (exit ${code})\n${stderr.trim()}`);
  }
  return stdout;
}
