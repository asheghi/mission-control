import type { Database } from "bun:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { initializeDatabase } from "../../../src/db/database/initializeDatabase";
import { WorkboardService } from "../../../src/app/workboard";
import { WorkboardEventBroker } from "../../../src/app/events";
import { authenticate } from "../../../src/auth/service/authenticate";
import { issueToken } from "../../../src/auth/service/issueToken";
import { createApiHandler } from "../../../src/api/app/createApiHandler";
import type { ComposeService } from "../../../src/compose/ComposeService";
import type { Actor } from "../../../src/domain/types";
import { advancingClock } from "./advancingClock";

export interface ApiFixture {
  readonly url: string;
  readonly service: WorkboardService;
  readonly db: Database;
  readonly broker: WorkboardEventBroker;
  readonly aliceToken: string;
  readonly agentToken: string;
  readonly alice: Actor;
  readonly agent: Actor;
}

export async function withApi(
  fn: (api: ApiFixture) => Promise<void>,
  overrides: { maxBodyBytes?: number; heartbeatMs?: number; compose?: ComposeService } = {},
): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), "wb-api-"));
  const db = initializeDatabase(dir);
  const broker = new WorkboardEventBroker();
  const clock = advancingClock();
  const service = new WorkboardService(db, clock, broker);
  const bootstrap: Actor = { participantId: 0, name: "bootstrap", kind: "human" };
  const aliceP = service.createParticipant(bootstrap, { name: "alice", kind: "human" });
  const agentP = service.createParticipant(bootstrap, { name: "agent-bot", kind: "agent" });
  const aliceToken = issueToken(db, { participantId: aliceP.id, name: "alice-token", now: clock.now() }).plaintext;
  const agentToken = issueToken(db, { participantId: agentP.id, name: "agent-token", now: clock.now() }).plaintext;

  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch: createApiHandler({
      service,
      broker,
      authenticate: (credential, now) => authenticate(db, credential, now),
      clock,
      ...(overrides.maxBodyBytes !== undefined ? { maxBodyBytes: overrides.maxBodyBytes } : {}),
      heartbeatMs: overrides.heartbeatMs ?? 30,
      ...(overrides.compose !== undefined ? { compose: overrides.compose } : {}),
    }),
  });

  try {
    await fn({
      url: `http://127.0.0.1:${server.port}`,
      service,
      db,
      broker,
      aliceToken,
      agentToken,
      alice: { participantId: aliceP.id, name: aliceP.name, kind: "human" },
      agent: { participantId: agentP.id, name: agentP.name, kind: "agent" },
    });
  } finally {
    void server.stop(true);
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
}
