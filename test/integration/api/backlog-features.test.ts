// Black-box HTTP tests for the planning features: due dates and estimates,
// atomic bulk updates, comment edit/delete, label management, and insights.
import { describe, expect, test } from "bun:test";
import type { Database } from "bun:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { initializeDatabase } from "../../../src/db/database/initializeDatabase";
import { WorkboardService } from "../../../src/app/workboard";
import { WorkboardEventBroker, type WorkboardEvent } from "../../../src/app/events";
import { authenticate } from "../../../src/auth/service/authenticate";
import { issueToken } from "../../../src/auth/service/issueToken";
import { createApiHandler } from "../../../src/api/app/createApiHandler";
import type { Actor, Clock } from "../../../src/domain/types";
import type { ApiEnvelope } from "../../helpers/api/ApiEnvelope";
import { readEnvelope } from "../../helpers/api/readEnvelope";

/** Starts on Wednesday 2026-03-11 and advances one second per read. */
function advancingClock(): Clock {
  let ticks = 0;
  const base = Date.parse("2026-03-11T09:00:00.000Z");
  return { now: () => new Date(base + (ticks += 1) * 1000).toISOString() };
}

interface Fixture {
  readonly url: string;
  readonly service: WorkboardService;
  readonly db: Database;
  readonly events: WorkboardEvent[];
  readonly alice: Actor;
  readonly bot: Actor;
  readonly call: (token: "alice" | "bot", method: string, path: string, body?: unknown) => Promise<{ status: number; json: ApiEnvelope }>;
}

async function withApi(fn: (fixture: Fixture) => Promise<void>): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), "wb-features-"));
  const db = initializeDatabase(dir);
  const broker = new WorkboardEventBroker();
  const events: WorkboardEvent[] = [];
  const unsubscribe = broker.subscribe((event) => events.push(event));
  const clock = advancingClock();
  const service = new WorkboardService(db, clock, broker);
  const bootstrap: Actor = { participantId: 0, name: "bootstrap", kind: "human" };
  const aliceP = service.createParticipant(bootstrap, { name: "alice", kind: "human" });
  const botP = service.createParticipant(bootstrap, { name: "bot", kind: "agent" });
  const tokens = {
    alice: issueToken(db, { participantId: aliceP.id, name: "a", now: clock.now() }).plaintext,
    bot: issueToken(db, { participantId: botP.id, name: "b", now: clock.now() }).plaintext,
  };
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch: createApiHandler({
      service,
      broker,
      authenticate: (credential, now) => authenticate(db, credential, now),
      clock,
      heartbeatMs: 30,
    }),
  });
  const url = `http://127.0.0.1:${server.port}`;
  try {
    await fn({
      url,
      service,
      db,
      events,
      alice: { participantId: aliceP.id, name: "alice", kind: "human" },
      bot: { participantId: botP.id, name: "bot", kind: "agent" },
      call: async (who, method, path, body) => {
        const response = await fetch(`${url}${path}`, {
          method,
          headers: {
            Authorization: `Bearer ${tokens[who]}`,
            ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
          },
          ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        });
        return { status: response.status, json: await readEnvelope(response) };
      },
    });
  } finally {
    unsubscribe();
    void server.stop(true);
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Let the broker's microtask delivery run. */
const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 5));

describe("due dates and estimates", () => {
  test("create, update, clear, and record history", async () => {
    await withApi(async ({ call }) => {
      const created = await call("alice", "POST", "/api/items", { title: "Ship", dueDate: "2026-03-20", estimate: 5 });
      expect(created.status).toBe(201);
      expect(created.json.data.item.dueDate).toBe("2026-03-20");
      expect(created.json.data.item.estimate).toBe(5);
      const id = created.json.data.item.id;

      const moved = await call("alice", "PATCH", `/api/items/${id}`, { dueDate: "2026-04-01", estimate: null });
      expect(moved.json.data.changedFields).toEqual(["dueDate", "estimate"]);
      expect(moved.json.data.item.dueDate).toBe("2026-04-01");
      expect(moved.json.data.item.estimate).toBeNull();
      const history = moved.json.data.history.map((entry) => [entry.field, entry.oldValue, entry.newValue]);
      expect(history).toContainEqual(["dueDate", "2026-03-20", "2026-04-01"]);
      expect(history).toContainEqual(["estimate", "5", null]);

      const same = await call("alice", "PATCH", `/api/items/${id}`, { dueDate: "2026-04-01" });
      expect(same.json.data.changedFields).toEqual([]);
    });
  });

  test("rejects impossible dates and out-of-range estimates", async () => {
    await withApi(async ({ call }) => {
      expect((await call("alice", "POST", "/api/items", { title: "x", dueDate: "2026-02-30" })).status).toBe(400);
      expect((await call("alice", "POST", "/api/items", { title: "x", dueDate: "tomorrow" })).status).toBe(400);
      expect((await call("alice", "POST", "/api/items", { title: "x", estimate: 1000 })).status).toBe(400);
      expect((await call("alice", "POST", "/api/items", { title: "x", estimate: 1.5 })).status).toBe(400);
    });
  });

  test("dueBefore lists only unfinished overdue items", async () => {
    await withApi(async ({ call }) => {
      const late = (await call("alice", "POST", "/api/items", { title: "late", dueDate: "2026-03-01" })).json.data.item.id;
      const lateDone = (await call("alice", "POST", "/api/items", { title: "late done", dueDate: "2026-03-01" })).json.data.item.id;
      await call("alice", "PATCH", `/api/items/${lateDone}`, { status: "done" });
      await call("alice", "POST", "/api/items", { title: "future", dueDate: "2026-05-01" });
      await call("alice", "POST", "/api/items", { title: "undated" });
      const listed = await call("alice", "GET", "/api/items?dueBefore=2026-03-11");
      expect(listed.json.data.map((item) => item.id)).toEqual([late]);
      expect((await call("alice", "GET", "/api/items?dueBefore=nope")).status).toBe(400);
    });
  });
});

describe("bulk update", () => {
  test("applies one patch to many items and adds/removes labels as deltas", async () => {
    await withApi(async ({ call, service, alice, events }) => {
      service.createLabel(alice, { name: "ui", color: "#112233" });
      service.createLabel(alice, { name: "api", color: "#445566" });
      const a = (await call("alice", "POST", "/api/items", { title: "a", labels: ["api"] })).json.data.item.id;
      const b = (await call("alice", "POST", "/api/items", { title: "b" })).json.data.item.id;
      events.length = 0;

      const result = await call("alice", "POST", "/api/items/bulk", {
        ids: [a, b, a],
        patch: { status: "doing", priority: 0, addLabels: ["ui"], removeLabels: ["api"], dueDate: "2026-03-30" },
      });
      expect(result.status).toBe(200);
      expect(result.json.data.updated.map((entry) => entry.id)).toEqual([a, b]);

      const itemA = (await call("alice", "GET", `/api/items/${a}`)).json.data.item;
      const itemB = (await call("alice", "GET", `/api/items/${b}`)).json.data.item;
      for (const item of [itemA, itemB]) {
        expect(item.status).toBe("doing");
        expect(item.priority).toBe(0);
        expect(item.dueDate).toBe("2026-03-30");
        expect(item.labels.map((label) => label.name)).toEqual(["ui"]);
      }
      await flush();
      expect(events.filter((event) => event.type === "item.updated").map((event) => event.itemId).sort()).toEqual([a, b].sort());
    });
  });

  test("is atomic: one bad id changes nothing", async () => {
    await withApi(async ({ call }) => {
      const a = (await call("alice", "POST", "/api/items", { title: "a" })).json.data.item.id;
      const failed = await call("alice", "POST", "/api/items/bulk", { ids: [a, 9999], patch: { status: "done" } });
      expect(failed.status).toBe(404);
      expect((await call("alice", "GET", `/api/items/${a}`)).json.data.item.status).toBe("todo");
    });
  });

  test("rejects per-item fields and empty patches", async () => {
    await withApi(async ({ call }) => {
      const a = (await call("alice", "POST", "/api/items", { title: "a" })).json.data.item.id;
      expect((await call("alice", "POST", "/api/items/bulk", { ids: [a], patch: { title: "x" } })).status).toBe(400);
      expect((await call("alice", "POST", "/api/items/bulk", { ids: [a], patch: {} })).status).toBe(400);
      expect((await call("alice", "POST", "/api/items/bulk", { ids: [], patch: { priority: 1 } })).status).toBe(400);
    });
  });

  test("a task without a parent cannot be produced in bulk", async () => {
    await withApi(async ({ call }) => {
      const a = (await call("alice", "POST", "/api/items", { title: "a" })).json.data.item.id;
      expect((await call("alice", "POST", "/api/items/bulk", { ids: [a], patch: { type: "task" } })).status).toBe(400);
    });
  });
});

describe("comment edit and delete", () => {
  test("the author edits, mentions are re-resolved, and editedAt is stamped", async () => {
    await withApi(async ({ call, events }) => {
      const id = (await call("alice", "POST", "/api/items", { title: "a" })).json.data.item.id;
      const comment = (await call("alice", "POST", `/api/items/${id}/comments`, { body: "hello" })).json.data.comment;
      expect(comment.editedAt).toBeNull();
      events.length = 0;

      const edited = await call("alice", "PATCH", `/api/comments/${comment.id}`, { body: "hello @bot" });
      expect(edited.status).toBe(200);
      expect(edited.json.data.body).toBe("hello @bot");
      expect(edited.json.data.editedAt).not.toBeNull();

      const work = await call("bot", "GET", "/api/me/work");
      expect(work.json.data.map((entry) => entry.item.id)).toEqual([id]);
      await flush();
      expect(events.map((event) => event.type)).toEqual(["comment.updated"]);
    });
  });

  test("another participant cannot edit or delete", async () => {
    await withApi(async ({ call }) => {
      const id = (await call("alice", "POST", "/api/items", { title: "a" })).json.data.item.id;
      const comment = (await call("alice", "POST", `/api/items/${id}/comments`, { body: "mine" })).json.data.comment;
      expect((await call("bot", "PATCH", `/api/comments/${comment.id}`, { body: "theirs" })).status).toBe(403);
      expect((await call("bot", "DELETE", `/api/comments/${comment.id}`)).status).toBe(403);
      expect((await call("alice", "PATCH", `/api/comments/${comment.id}`, { body: "  " })).status).toBe(400);
    });
  });

  test("delete removes the comment and its mentions", async () => {
    await withApi(async ({ call }) => {
      const id = (await call("alice", "POST", "/api/items", { title: "a" })).json.data.item.id;
      const comment = (await call("alice", "POST", `/api/items/${id}/comments`, { body: "ping @bot" })).json.data.comment;
      expect((await call("bot", "GET", "/api/me/work")).json.data).toHaveLength(1);
      expect((await call("alice", "DELETE", `/api/comments/${comment.id}`)).status).toBe(200);
      expect((await call("alice", "GET", `/api/items/${id}`)).json.data.comments).toEqual([]);
      expect((await call("bot", "GET", "/api/me/work")).json.data as readonly unknown[]).toEqual([]);
      expect((await call("alice", "DELETE", `/api/comments/${comment.id}`)).status).toBe(404);
    });
  });
});

describe("label management", () => {
  test("rename, recolor, conflict, and delete with per-item history", async () => {
    await withApi(async ({ call }) => {
      const ui = (await call("alice", "POST", "/api/labels", { name: "ui", color: "#112233" })).json.data;
      await call("alice", "POST", "/api/labels", { name: "api", color: "#445566" });
      const id = (await call("alice", "POST", "/api/items", { title: "a", labels: ["ui"] })).json.data.item.id;

      const renamed = await call("alice", "PATCH", `/api/labels/${ui.id}`, { name: "frontend", color: "#abcdef" });
      expect(renamed.json.data).toMatchObject({ name: "frontend", color: "#abcdef" });
      expect((await call("alice", "PATCH", `/api/labels/${ui.id}`, { name: "API" })).status).toBe(409);

      expect((await call("alice", "DELETE", `/api/labels/${ui.id}`)).status).toBe(200);
      const detail = (await call("alice", "GET", `/api/items/${id}`)).json.data;
      expect(detail.item.labels).toEqual([]);
      expect(detail.history.at(-1)).toMatchObject({ field: "label.removed", oldValue: "frontend" });
      expect((await call("alice", "DELETE", `/api/labels/${ui.id}`)).status).toBe(404);
    });
  });
});

describe("insights", () => {
  test("aggregates status, type, assignee, label, due buckets, throughput, and activity", async () => {
    await withApi(async ({ call, service, alice, bot }) => {
      service.createLabel(alice, { name: "ui", color: "#112233" });
      const late = (await call("alice", "POST", "/api/items", {
        title: "late", dueDate: "2026-03-01", estimate: 3, assigneeId: bot.participantId, labels: ["ui"],
      })).json.data.item.id;
      const soon = (await call("alice", "POST", "/api/items", { title: "soon", dueDate: "2026-03-14", estimate: 2, type: "bug" })).json.data.item.id;
      const done = (await call("alice", "POST", "/api/items", { title: "done", estimate: 8 })).json.data.item.id;
      await call("alice", "PATCH", `/api/items/${done}`, { status: "done" });
      await call("alice", "PATCH", `/api/items/${soon}`, { status: "blocked" });

      const response = await call("alice", "GET", "/api/insights?today=2026-03-11");
      expect(response.status).toBe(200);
      const data = response.json.data;
      expect(data.today).toBe("2026-03-11");
      expect(data.totals).toEqual({
        total: 3, open: 2, todo: 1, doing: 0, blocked: 1, done: 1,
        openPoints: 5, donePoints: 8, unassignedOpen: 1, overdue: 1, dueThisWeek: 1,
      });
      expect(data.byType.find((row) => row.type === "bug") as unknown).toEqual({ type: "bug", open: 1, done: 0 });
      expect(data.byAssignee).toEqual([
        { assignee: { id: bot.participantId, name: "bot", kind: "agent" }, todo: 1, doing: 0, blocked: 0, points: 3 },
        { assignee: null, todo: 0, doing: 0, blocked: 1, points: 2 },
      ]);
      expect(data.byLabel.map((row) => [row.label.name, row.open])).toEqual([["ui", 1]]);
      expect(data.overdueItems.map((item) => item.id)).toEqual([late]);
      expect(data.dueSoonItems.map((item) => item.id)).toEqual([soon]);
      expect(data.throughput).toHaveLength(8);
      expect(data.throughput.at(-1)).toEqual({ weekStart: "2026-03-09", created: 3, closed: 1 });
      expect(data.activity[0]).toMatchObject({ itemId: soon, itemTitle: "soon", field: "status", newValue: "blocked" });
      expect((await call("alice", "GET", "/api/insights?today=bad")).status).toBe(400);
    });
  });
});
