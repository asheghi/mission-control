import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runE2eCommand } from "./runE2eCommand";
import { startBinaryServer } from "./startBinaryServer";

export interface BinaryBoard {
  readonly baseUrl: string;
  /** A live bearer token for the `admin` participant. */
  readonly token: string;
  stop(): Promise<void>;
}

/** An initialised board in a clean temp directory, served by the compiled binary. */
export async function startBinaryBoard(): Promise<BinaryBoard> {
  const dir = mkdtempSync(join(tmpdir(), "wb-binary-"));
  const dataArgs = ["--dir", "./wb_data"];
  const participant = runE2eCommand(["participant", "add", ...dataArgs, "--name", "admin", "--kind", "human"], dir);
  const tokenRun = runE2eCommand(["token", "create", ...dataArgs, "--participant", "admin", "--name", "bootstrap"], dir);
  const token = tokenRun.stdout.trim().split("\n").find((line) => line.startsWith("wb_"));
  if (participant.code !== 0 || token === undefined) {
    rmSync(dir, { recursive: true, force: true });
    throw new Error(`could not set up a board: ${participant.stderr}${tokenRun.stderr}`);
  }
  const server = await startBinaryServer(dir).catch((error: unknown) => {
    rmSync(dir, { recursive: true, force: true });
    throw error;
  });
  return {
    baseUrl: server.baseUrl,
    token,
    stop: async () => {
      await server.kill();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}
