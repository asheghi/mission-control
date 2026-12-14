import type { Database } from "bun:sqlite";
import { WorkboardService } from "../../src/app/workboard";
import type { EventPublisher } from "../../src/app/events";
import type { Actor, Clock } from "../../src/domain/types";
import { withTempDatabase } from "./withTempDatabase";

function advancingClock(): Clock {
  let ticks = 0;
  const base = Date.parse("2026-01-01T00:00:00.000Z");
  return { now: () => new Date(base + (ticks += 1) * 1000).toISOString() };
}

export interface ServiceFixture {
  readonly service: WorkboardService;
  readonly alice: Actor;
  readonly agent: Actor;
}

export function withServiceFixture(
  fn: (fx: ServiceFixture, db: Database) => void,
  clock: Clock = advancingClock(),
  events?: EventPublisher,
): void {
  withTempDatabase((db) => {
    const service = new WorkboardService(db, clock, events);
    const bootstrap: Actor = { participantId: 0, name: "bootstrap", kind: "human" };
    const alice = service.createParticipant(bootstrap, { name: "alice", kind: "human" });
    const bot = service.createParticipant(bootstrap, { name: "bot", kind: "agent" });
    fn(
      {
        service,
        alice: { participantId: alice.id, name: alice.name, kind: alice.kind },
        agent: { participantId: bot.id, name: bot.name, kind: bot.kind },
      },
      db,
    );
  });
}

