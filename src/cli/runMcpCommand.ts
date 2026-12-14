import { systemClock } from "../domain/types/systemClock";
import { resolveLocalActor } from "../app/local-actor";
import { WorkboardService } from "../app/workboard";
import { resolveBlobStore } from "../storage/config/resolveBlobStore";
import { runStdioMcpServer } from "../mcp/stdio";
import type { CommandContext } from "../cli";
import { value } from "./value";
import { openInitializedDb } from "./openInitializedDb";

export async function runMcpCommand(ctx: CommandContext): Promise<number> {
  const actorName = value(ctx.globalArgs, "as") ?? process.env.WORKBOARD_USER ?? "local";
  if (value(ctx.globalArgs, "as") === undefined && process.env.WORKBOARD_USER === undefined) {
    // Keep stdio clean: chatter belongs on stderr, never stdout (JSON-RPC).
    console.error("[workboard] no --as given; attributing work to 'local'");
  }
  const db = openInitializedDb(ctx);
  try {
    // The stdio server exposes the same tools as HTTP, so it needs the same
    // blob storage; without it every attachment tool would fail with "no
    // attachment storage is configured".
    const { store } = resolveBlobStore({ dataDir: ctx.dataDir });
    const service = new WorkboardService(db, systemClock, undefined, { blobs: store });
    const actor = resolveLocalActor(service, actorName);
    await runStdioMcpServer(service, actor);
    return 0;
  } finally {
    db.close();
  }
}
