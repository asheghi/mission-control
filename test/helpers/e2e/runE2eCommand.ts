import { e2eCommand } from "./e2eCommand";

export interface CommandResult {
  readonly code: number;
  readonly stdout: string;
  readonly stderr: string;
}

/** Run one CLI command to completion and capture its output. */
export function runE2eCommand(args: readonly string[], cwd: string): CommandResult {
  const result = Bun.spawnSync(e2eCommand(args), { cwd, stdout: "pipe", stderr: "pipe", stdin: "ignore" });
  return {
    code: result.exitCode,
    stdout: new TextDecoder().decode(result.stdout),
    stderr: new TextDecoder().decode(result.stderr),
  };
}
