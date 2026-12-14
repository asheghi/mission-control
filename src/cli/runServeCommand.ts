import type { Database } from "bun:sqlite";
import { WorkboardEventBroker } from "../app/events";
import { WorkboardService } from "../app/workboard";
import { authenticate } from "../auth/service/authenticate";
import { createApiHandler } from "../api/app/createApiHandler";
import { ComposeService } from "../compose/ComposeService";
import { initializeDatabase } from "../db/database/initializeDatabase";
import { systemClock } from "../domain/types/systemClock";
import type { Clock } from "../domain/types";
import { releaseServePid } from "../maintenance/serve-lock/releaseServePid";
import { updateServeInfo } from "../maintenance/serve-lock/updateServeInfo";
import { resolveBlobStore } from "../storage/config/resolveBlobStore";
import { STATIC_ASSETS } from "../web/static-assets";
import type { CommandContext } from "../cli";
import { claimServeDirectory } from "./claimServeDirectory";
import { flag } from "./flag";
import { parseArgs } from "./parseArgs";
import { resolveServeAddress } from "./resolveServeAddress";
import { resolveSessionToken } from "./resolveSessionToken";
import { waitForShutdown } from "./waitForShutdown";

export async function runServeCommand(ctx: CommandContext, rest: readonly string[]): Promise<number> {
  const args = parseArgs(rest, new Set(["host", "port", "token"]));
  const { host, urlHost, port } = resolveServeAddress(args);
  const dataDir = claimServeDirectory(ctx.dataDir, host, port);

  let db: Database;
  let server: ReturnType<typeof Bun.serve> | undefined;
  try {
    db = initializeDatabase(dataDir);
  } catch (error) {
    releaseServePid(dataDir, process.pid);
    throw error;
  }
  try {
    const clock: Clock = systemClock;
    const broker = new WorkboardEventBroker(clock);
    const { store: blobStore } = resolveBlobStore({ dataDir });
    const service = new WorkboardService(db, clock, broker, { blobs: blobStore });
    // Startup maintenance, before anyone is served: interrupted uploads leave
    // `pending` rows, and any deletion queued by a previous run may still owe
    // bytes. The sweep drains only when it finds stale rows, so an explicit
    // drain runs too — a board whose last shutdown happened mid-cascade would
    // otherwise never work off its queue.
    void service
      .sweepPendingAttachments()
      .then(() => service.drainBlobDeletions())
      .catch(() => {});
    // The handler is built before Bun.serve returns, so hold the server in a
    // mutable binding: the SSE route calls back into it to exempt its streaming
    // response from the idle timeout that would otherwise end a live feed.
    const handler = createApiHandler({
      service,
      broker,
      authenticate: (credential, now) => authenticate(db, credential, now),
      clock,
      staticAssets: STATIC_ASSETS,
      // Composing runs local agent CLIs (claude, codex, opencode) for signed-in
      // people. `--no-compose` or WORKBOARD_COMPOSE=off turns it off.
      ...(composeEnabled(args) ? { compose: new ComposeService() } : {}),
      disableIdleTimeout: (request) => server?.timeout(request, 0),
    });
    server = Bun.serve({ hostname: host, port, fetch: handler });
    const appUrl = `http://${urlHost}:${server.port}`;
    updateServeInfo(dataDir, { hostname: host, port: server.port, appUrl });
    // One write so the banner cannot be split across pipe chunks mid-line.
    const lines = [
      `workboard listening on ${appUrl}`,
      `  REST:  ${appUrl}/api/health`,
      `  MCP:   ${appUrl}/mcp`,
    ];
    // The link carries the token in a URL fragment: a fragment never reaches
    // the server, and the web client stores it and strips it from the address
    // bar immediately (see consumeTokenFromHash in src/web/api/consumeTokenFromHash.ts).
    const { tokenForLink, sessionTokenId } = resolveSessionToken(db, service, args);
    if (flag(args, "hide-token")) {
      lines.push(`  Web:   ${appUrl}/`);
    } else if (tokenForLink !== undefined && tokenForLink !== "") {
      lines.push(`  Web UI: ${appUrl}/#token=${tokenForLink}`);
    } else {
      lines.push(`  Web:   ${appUrl}/ (no participant to sign in as; run: workboard init)`);
    }
    console.error(lines.join("\n"));

    await waitForShutdown(() => {
      void server?.stop(true);
      if (sessionTokenId !== null) {
        db.run("UPDATE api_tokens SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL", [systemClock.now(), sessionTokenId]);
      }
    });
    return 0;
  } finally {
    // Close the database before releasing ownership so restore cannot race it.
    void server?.stop(true);
    try { db.close(); } finally { releaseServePid(dataDir, process.pid); }
  }
}

function composeEnabled(args: ReturnType<typeof parseArgs>): boolean {
  return !flag(args, "no-compose") && process.env.WORKBOARD_COMPOSE !== "off";
}
