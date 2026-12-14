// Task 8 black-box HTTP tests: every endpoint is exercised through a real
// Bun.serve instance with fetch — no direct service calls in assertions
// unless seeding (tokens) or driving SSE mutations.
import { describe, expect, test } from "bun:test";
import { authHeader } from "../../helpers/api/authHeader";
import { probe } from "../../helpers/api/probe";
import { withApi } from "../../helpers/api/withApi";

describe("REST API: items", () => {
  test("item lifecycle: create, read, patch, delete through HTTP", async () => {
    await withApi(async ({ url, aliceToken, agentToken, agent }) => {
      const created = await probe(
        fetch(`${url}/api/items`, {
          method: "POST",
          headers: { ...authHeader(aliceToken), "Content-Type": "application/json" },
          body: JSON.stringify({ title: "Ship it", body: "ping @agent-bot", priority: 3 }),
        }),
      );
      expect(created.status).toBe(201);
      const itemId = created.body.data.item.id;
      expect(created.body.data.item.status).toBe("todo");
      expect(created.body.data.item.commentCount).toBe(0);
      expect(created.body.data.history).toHaveLength(1);

      const fetched = await probe(fetch(`${url}/api/items/${itemId}`, { headers: authHeader(aliceToken) }));
      expect(fetched.status).toBe(200);
      expect(fetched.body.data.item.title).toBe("Ship it");

      const patched = await probe(
        fetch(`${url}/api/items/${itemId}`, {
          method: "PATCH",
          headers: { ...authHeader(aliceToken), "Content-Type": "application/json" },
          body: JSON.stringify({ status: "doing", assigneeId: agent.participantId }),
        }),
      );
      expect(patched.status).toBe(200);
      expect(patched.body.data.changedFields).toEqual(["status", "assignee"]);

      // Different-field patches from two participants do not clobber each other.
      const patchA = await probe(
        fetch(`${url}/api/items/${itemId}`, {
          method: "PATCH",
          headers: { ...authHeader(aliceToken), "Content-Type": "application/json" },
          body: JSON.stringify({ title: "Renamed" }),
        }),
      );
      const patchB = await probe(
        fetch(`${url}/api/items/${itemId}`, {
          method: "PATCH",
          headers: { ...authHeader(agentToken), "Content-Type": "application/json" },
          body: JSON.stringify({ priority: 1 }),
        }),
      );
      expect(patchA.status).toBe(200);
      expect(patchB.status).toBe(200);
      const detail = await probe(fetch(`${url}/api/items/${itemId}`, { headers: authHeader(aliceToken) }));
      expect(detail.body.data.item.title).toBe("Renamed");
      expect(detail.body.data.item.priority).toBe(1);
      expect(detail.body.data.item.assignee?.id).toBe(agent.participantId);

      const noOp = await probe(
        fetch(`${url}/api/items/${itemId}`, {
          method: "PATCH",
          headers: { ...authHeader(aliceToken), "Content-Type": "application/json" },
          body: JSON.stringify({ title: "Renamed" }),
        }),
      );
      expect(noOp.body.data.changedFields).toEqual([]);

      const deleted = await probe(fetch(`${url}/api/items/${itemId}`, { method: "DELETE", headers: authHeader(aliceToken) }));
      expect(deleted.status).toBe(200);
      expect(deleted.body.data.deleted).toBe(true);

      const gone = await probe(fetch(`${url}/api/items/${itemId}`, { headers: authHeader(aliceToken) }));
      expect(gone.status).toBe(404);
      expect(gone.body.error.code).toBe("NOT_FOUND");
    });
  });


  test("invalid inputs, spoofed actor fields, and malformed JSON are 400s", async () => {
    await withApi(async ({ url, aliceToken }) => {
      const headers = { ...authHeader(aliceToken), "Content-Type": "application/json" };

      const empty = await probe(fetch(`${url}/api/items`, { method: "POST", headers, body: "{}" }));
      expect(empty.status).toBe(400);
      expect(empty.body.error.code).toBe("VALIDATION");
      expect(empty.body.error.details.issues.length).toBeGreaterThan(0);

      const spoofed = await probe(
        fetch(`${url}/api/items`, { method: "POST", headers, body: JSON.stringify({ title: "x", createdBy: 99 }) }),
      );
      expect(spoofed.status).toBe(400);
      expect(spoofed.body.error.code).toBe("VALIDATION");

      const malformed = await probe(fetch(`${url}/api/items`, { method: "POST", headers, body: "{oops" }));
      expect(malformed.status).toBe(400);
      expect(malformed.body.error.code).toBe("VALIDATION");

      const badQuery = await probe(fetch(`${url}/api/items?limit=nope`, { headers: authHeader(aliceToken) }));
      expect(badQuery.status).toBe(400);
    });
  });


  test("list filters and cursor pagination over HTTP", async () => {
    await withApi(async ({ url, aliceToken, agent }) => {
      const headers = { ...authHeader(aliceToken), "Content-Type": "application/json" };
      await probe(fetch(`${url}/api/labels`, { method: "POST", headers, body: JSON.stringify({ name: "bug", color: "#FF0000" }) }));
      await probe(fetch(`${url}/api/items`, { method: "POST", headers, body: JSON.stringify({ title: "one", labels: ["bug"] }) }));
      await probe(fetch(`${url}/api/items`, { method: "POST", headers, body: JSON.stringify({ title: "two" }) }));
      const third = await probe(fetch(`${url}/api/items`, { method: "POST", headers, body: JSON.stringify({ title: "three" }) }));
      const thirdId = third.body.data.item.id;
      await probe(
        fetch(`${url}/api/items/${thirdId}`, { method: "PATCH", headers, body: JSON.stringify({ status: "doing", assigneeId: agent.participantId }) }),
      );

      const byLabel = await probe(fetch(`${url}/api/items?label=bug`, { headers: authHeader(aliceToken) }));
      expect(byLabel.body.data.map((i: { title: string }) => i.title)).toEqual(["one"]);

      const byStatus = await probe(fetch(`${url}/api/items?status=todo`, { headers: authHeader(aliceToken) }));
      expect(byStatus.body.data).toHaveLength(2);

      const byQ = await probe(fetch(`${url}/api/items?q=tw`, { headers: authHeader(aliceToken) }));
      expect(byQ.body.data.map((i: { title: string }) => i.title)).toEqual(["two"]);

      const unassigned = await probe(fetch(`${url}/api/items?assignee=unassigned`, { headers: authHeader(aliceToken) }));
      expect(unassigned.body.data).toHaveLength(2);

      const byAssigneeName = await probe(fetch(`${url}/api/items?assignee=agent-bot`, { headers: authHeader(aliceToken) }));
      expect(byAssigneeName.body.data.map((i: { title: string }) => i.title)).toEqual(["three"]);

      const unknownAssignee = await probe(fetch(`${url}/api/items?assignee=nobody`, { headers: authHeader(aliceToken) }));
      expect(unknownAssignee.body.data as readonly unknown[]).toEqual([]);

      const page1 = await probe(fetch(`${url}/api/items?limit=2`, { headers: authHeader(aliceToken) }));
      expect(page1.body.data).toHaveLength(2);
      expect(page1.body.meta.nextCursor).not.toBeNull();
      const page2 = await probe(fetch(`${url}/api/items?limit=2&cursor=${encodeURIComponent(page1.body.meta.nextCursor)}`, { headers: authHeader(aliceToken) }));
      expect([...page1.body.data, ...page2.body.data]).toHaveLength(3);
    });
  });


  test("patching an unknown assignee yields 404, not a foreign-key 500", async () => {
    await withApi(async ({ url, aliceToken }) => {
      const created = await probe(
        fetch(`${url}/api/items`, {
          method: "POST",
          headers: { ...authHeader(aliceToken), "Content-Type": "application/json" },
          body: JSON.stringify({ title: "FK probe" }),
        }),
      );
      expect(created.status).toBe(201);
      const id = (created.body.data as { item: { id: number } }).item.id;

      const patched = await probe(
        fetch(`${url}/api/items/${id}`, {
          method: "PATCH",
          headers: { ...authHeader(aliceToken), "Content-Type": "application/json" },
          body: JSON.stringify({ assigneeId: 999_999 }),
        }),
      );
      expect(patched.status).toBe(404);
      expect(patched.body.error.code).toBe("NOT_FOUND");
    });
  });

});
