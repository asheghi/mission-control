// Task 6 contract tests: WorkboardService participants, integrity and events.
import { describe, expect, test } from "bun:test";
import { WorkboardEventBroker } from "../../src/app/events";
import type { WorkboardEvent } from "../../src/app/events";
import { ConflictError } from "../../src/domain/errors/ConflictError";
import { withServiceFixture as withFixture } from "../helpers/withServiceFixture";

describe("WorkboardService participants and labels", () => {
  test("create with palette default, list, and duplicate conflicts", () => {
    withFixture(({ service, alice }) => {
      const participants = service.listParticipants(alice);
      expect(participants.map((p) => p.name)).toEqual(["alice", "bot"]);
      expect(participants.every((p) => /^#[0-9A-Fa-f]{6}$/.test(p.avatarColor))).toBe(true);

      service.createParticipant(alice, { name: "carol", kind: "human" });
      expect(() => service.createParticipant(alice, { name: "CAROL", kind: "human" })).toThrow(ConflictError);

      service.createLabel(alice, { name: "bug", color: "#FF0000" });
      expect(() => service.createLabel(alice, { name: "BUG", color: "#00FF00" })).toThrow(ConflictError);
      expect(service.listLabels(alice).map((l) => l.name)).toEqual(["bug"]);
    });
  });
});

describe("WorkboardService transactional integrity", () => {
  test("forced failure during mention insertion rolls back the whole mutation", () => {
    withFixture(({ service, alice, agent }, db) => {
      db.exec(
        "CREATE TRIGGER force_mentions_fail BEFORE INSERT ON mentions BEGIN SELECT RAISE(ABORT, 'forced failure'); END;",
      );

      expect(() => service.createItem(alice, { title: "Rollback", body: "ping @bot" })).toThrow(/forced failure/);

      const counts = (table: string): number =>
        (db.query(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;
      expect(counts("items")).toBe(0);
      expect(counts("history")).toBe(0);
      expect(counts("item_labels")).toBe(0);
      expect(counts("mentions")).toBe(0);
      expect(counts("participants")).toBe(2);

      // Same guarantee for a comment with mentions.
      const item = service.createItem(alice, { title: "No mentions", body: "clean" });
      db.exec("DROP TRIGGER force_mentions_fail;");
      db.exec(
        "CREATE TRIGGER force_mentions_fail BEFORE INSERT ON mentions BEGIN SELECT RAISE(ABORT, 'forced failure'); END;",
      );
      expect(() => service.addComment(agent, item.item.id, { body: "cc @alice" })).toThrow(/forced failure/);
      expect((db.query("SELECT COUNT(*) AS n FROM comments").get() as { n: number }).n).toBe(0);
    });
  });
});

describe("WorkboardService event publication", () => {
  function flushMicrotasks(): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, 0));
  }

  test("events are published only after commit and nothing on rollback", async () => {
    const broker = new WorkboardEventBroker();
    const received: WorkboardEvent[] = [];
    withFixture(
      ({ service, alice }, db) => {
        // While delivering, the committed row must already be visible.
        broker.subscribe((event) => {
          received.push(event);
          if (event.itemId !== null) service.getItem(alice, event.itemId);
        });

        // Rolled-back mutation: no events.
        db.exec(
          "CREATE TRIGGER force_mentions_fail BEFORE INSERT ON mentions BEGIN SELECT RAISE(ABORT, 'forced failure'); END;",
        );
        expect(() => service.createItem(alice, { title: "Broken", body: "ping @bot" })).toThrow(/forced failure/);

        // Committed mutation: exactly one event, delivered after commit.
        db.exec("DROP TRIGGER force_mentions_fail;");
        service.createItem(alice, { title: "Works", body: "ping @bot" });
      },
      undefined,
      broker,
    );
    await flushMicrotasks();
    expect(received).toHaveLength(1);
    expect(received[0]?.type).toBe("item.created");
    expect(received[0]?.itemId).toBe(1);
  });

  test("mutation methods publish their event types", async () => {
    const broker = new WorkboardEventBroker();
    const types: string[] = [];
    withFixture(
      ({ service, alice, agent }) => {
        broker.subscribe((event) => types.push(event.type));

        service.createParticipant(alice, { name: "carol", kind: "human" });
        service.createLabel(alice, { name: "bug", color: "#FF0000" });
        const item = service.createItem(alice, { title: "T", labels: ["bug"], assigneeId: agent.participantId });
        service.updateItem(alice, item.item.id, { status: "doing" });
        service.addComment(agent, item.item.id, { body: "hi" });
        service.updateItem(alice, item.item.id, { title: "T" }); // no-op: no event
        service.deleteItem(alice, item.item.id);
      },
      undefined,
      broker,
    );
    await flushMicrotasks();
    expect(types).toEqual([
      "participant.created",
      "label.created",
      "item.created",
      "item.updated",
      "comment.created",
      "item.deleted",
    ]);
  });
});
