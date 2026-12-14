// Task 8 black-box HTTP tests: every endpoint is exercised through a real
// Bun.serve instance with fetch — no direct service calls in assertions
// unless seeding (tokens) or driving SSE mutations.
import { describe, expect, test } from "bun:test";
import { authHeader } from "../../helpers/api/authHeader";
import { probe } from "../../helpers/api/probe";
import { withApi } from "../../helpers/api/withApi";

describe("REST API: comments, participants, labels", () => {
  test("comments create, mention, and surface in detail", async () => {
    await withApi(async ({ url, aliceToken, agentToken }) => {
      const created = await probe(
        fetch(`${url}/api/items`, {
          method: "POST",
          headers: { ...authHeader(aliceToken), "Content-Type": "application/json" },
          body: JSON.stringify({ title: "Commented" }),
        }),
      );
      const itemId = created.body.data.item.id;

      const comment = await probe(
        fetch(`${url}/api/items/${itemId}/comments`, {
          method: "POST",
          headers: { ...authHeader(agentToken), "Content-Type": "application/json" },
          body: JSON.stringify({ body: "On it. cc @alice" }),
        }),
      );
      expect(comment.status).toBe(201);
      expect(comment.body.data.comment.author.name).toBe("agent-bot");
      expect(comment.body.data.mentionedParticipants.map((p: { name: string }) => p.name)).toEqual(["alice"]);

      const detail = await probe(fetch(`${url}/api/items/${itemId}`, { headers: authHeader(aliceToken) }));
      expect(detail.body.data.comments).toHaveLength(1);

      const work = await probe(fetch(`${url}/api/me/work`, { headers: authHeader(aliceToken) }));
      expect(work.body.data.map((w: { item: { id: number } }) => w.item.id)).toContain(itemId);

      const blank = await probe(
        fetch(`${url}/api/items/${itemId}/comments`, {
          method: "POST",
          headers: { ...authHeader(agentToken), "Content-Type": "application/json" },
          body: JSON.stringify({ body: "   " }),
        }),
      );
      expect(blank.status).toBe(400);
    });
  });


  test("participants and labels endpoints with conflict mapping", async () => {
    await withApi(async ({ url, aliceToken }) => {
      const headers = { ...authHeader(aliceToken), "Content-Type": "application/json" };

      const listed = await probe(fetch(`${url}/api/participants`, { headers: authHeader(aliceToken) }));
      expect(listed.body.data).toHaveLength(2);

      const created = await probe(
        fetch(`${url}/api/participants`, { method: "POST", headers, body: JSON.stringify({ name: "carol", kind: "human" }) }),
      );
      expect(created.status).toBe(201);
      expect(created.body.data.avatarColor).toMatch(/^#[0-9A-Fa-f]{6}$/);

      const duplicate = await probe(
        fetch(`${url}/api/participants`, { method: "POST", headers, body: JSON.stringify({ name: "CAROL", kind: "human" }) }),
      );
      expect(duplicate.status).toBe(409);
      expect(duplicate.body.error.code).toBe("CONFLICT");

      const label = await probe(fetch(`${url}/api/labels`, { method: "POST", headers, body: JSON.stringify({ name: "bug", color: "#FF0000" }) }));
      expect(label.status).toBe(201);

      const labelDupe = await probe(fetch(`${url}/api/labels`, { method: "POST", headers, body: JSON.stringify({ name: "bug", color: "#00FF00" }) }));
      expect(labelDupe.status).toBe(409);

      const labels = await probe(fetch(`${url}/api/labels`, { headers: authHeader(aliceToken) }));
      expect(labels.body.data).toHaveLength(1);
    });
  });


  test("PATCH /api/participants/:id renames with conflict and not-found mapping", async () => {
    await withApi(async ({ url, aliceToken }) => {
      const headers = { ...authHeader(aliceToken), "Content-Type": "application/json" };

      const created = await probe(
        fetch(`${url}/api/participants`, { method: "POST", headers, body: JSON.stringify({ name: "carol", kind: "human" }) }),
      );
      const carolId: number = created.body.data.id;

      const renamed = await probe(
        fetch(`${url}/api/participants/${carolId}`, { method: "PATCH", headers, body: JSON.stringify({ name: "playwright" }) }),
      );
      expect(renamed.status).toBe(200);
      expect(renamed.body.data.name).toBe("playwright");
      expect(renamed.body.data.kind).toBe("human");

      const conflict = await probe(
        fetch(`${url}/api/participants/${carolId}`, { method: "PATCH", headers, body: JSON.stringify({ name: "ALICE" }) }),
      );
      expect(conflict.status).toBe(409);
      expect(conflict.body.error.code).toBe("CONFLICT");

      const missing = await probe(
        fetch(`${url}/api/participants/999`, { method: "PATCH", headers, body: JSON.stringify({ name: "ghost" }) }),
      );
      expect(missing.status).toBe(404);
      expect(missing.body.error.code).toBe("NOT_FOUND");

      const invalid = await probe(
        fetch(`${url}/api/participants/${carolId}`, { method: "PATCH", headers, body: JSON.stringify({ name: "bad name" }) }),
      );
      expect(invalid.status).toBe(400);

      // Renaming the bootstrap admin keeps resolving for token auth used by
      // alice: list still works after the write.
      const listed = await probe(fetch(`${url}/api/participants`, { headers: authHeader(aliceToken) }));
      expect(listed.body.data.some((p) => p.name === "playwright")).toBe(true);
    });
  });


  test("web board and label editor payloads: commentCount, agent kind, label patch", async () => {
    await withApi(async ({ url, aliceToken, agent }) => {
      const headers = { ...authHeader(aliceToken), "Content-Type": "application/json" };
      await probe(fetch(`${url}/api/labels`, { method: "POST", headers, body: JSON.stringify({ name: "bug", color: "#FF0000" }) }));
      await probe(fetch(`${url}/api/labels`, { method: "POST", headers, body: JSON.stringify({ name: "urgent", color: "#FF8800" }) }));

      const item = await probe(
        fetch(`${url}/api/items`, { method: "POST", headers, body: JSON.stringify({ title: "labelled work", labels: ["bug"] }) }),
      );
      const id = item.body.data.item.id;

      // Board cards read commentCount (and assignee.kind for the agent marker)
      // straight off the payload — no extra request per card.
      expect(item.body.data.item.commentCount).toBe(0);
      expect(item.body.data.item.assignee).toBeNull();

      const patchAssignee = await probe(
        fetch(`${url}/api/items/${id}`, { method: "PATCH", headers, body: JSON.stringify({ assigneeId: agent.participantId }) }),
      );
      expect(patchAssignee.status).toBe(200);
      expect(patchAssignee.body.data.item.assignee).toMatchObject({ name: "agent-bot", kind: "agent" });

      const listed = await probe(fetch(`${url}/api/items?limit=100`, { headers: authHeader(aliceToken) }));
      const card = listed.body.data.find((row) => row.id === id);
      if (card === undefined) throw new Error("the labelled card is missing from the list");
      expect(card.commentCount).toBe(0);
      expect(card.assignee?.kind).toBe("agent");
      expect(card.labels.map((label) => label.name)).toEqual(["bug"]);

      // Comment count is server data on the card, not a client-side guess.
      await probe(fetch(`${url}/api/items/${id}/comments`, { method: "POST", headers, body: JSON.stringify({ body: "first" }) }));
      await probe(fetch(`${url}/api/items/${id}/comments`, { method: "POST", headers, body: JSON.stringify({ body: "second" }) }));
      const afterComments = await probe(fetch(`${url}/api/items/${id}`, { headers: authHeader(aliceToken) }));
      expect(afterComments.body.data.item.commentCount).toBe(2);

      // The label editor attaches an EXISTING label by sending the whole
      // replacement set; an unknown name is a 404, so the editor must create
      // the label first (POST /api/labels) exactly as it does for a typed name.
      const attachUnknown = await probe(
        fetch(`${url}/api/items/${id}`, { method: "PATCH", headers, body: JSON.stringify({ labels: ["bug", "brand-new"] }) }),
      );
      expect(attachUnknown.status).toBe(404);
      expect(attachUnknown.body.error.code).toBe("NOT_FOUND");
      expect(attachUnknown.body.data).toBeUndefined();

      const created = await probe(
        fetch(`${url}/api/labels`, { method: "POST", headers, body: JSON.stringify({ name: "brand-new", color: "#3B82F6" }) }),
      );
      expect(created.status).toBe(201);
      const duplicate = await probe(
        fetch(`${url}/api/labels`, { method: "POST", headers, body: JSON.stringify({ name: "brand-new", color: "#10B981" }) }),
      );
      expect(duplicate.status).toBe(409); // the editor treats 409 as "attach it"

      const attachedNew = await probe(
        fetch(`${url}/api/items/${id}`, { method: "PATCH", headers, body: JSON.stringify({ labels: ["bug", "brand-new"] }) }),
      );
      expect(attachedNew.body.data.item.labels.map((label: { name: string }) => label.name).sort()).toEqual(["brand-new", "bug"]);
      // Back to one label so the removal assertions below stay meaningful.
      await probe(fetch(`${url}/api/items/${id}`, { method: "PATCH", headers, body: JSON.stringify({ labels: ["bug"] }) }));

      // The label editor sends the whole replacement set by name.
      const added = await probe(
        fetch(`${url}/api/items/${id}`, { method: "PATCH", headers, body: JSON.stringify({ labels: ["bug", "urgent"] }) }),
      );
      expect(added.status).toBe(200);
      expect(added.body.data.item.labels.map((label: { name: string }) => label.name).sort()).toEqual(["bug", "urgent"]);
      expect(added.body.data.changedFields).toContain("labels");
      expect(added.body.data.history.map((entry: { field: string }) => entry.field)).toContain("label.added");

      const removed = await probe(
        fetch(`${url}/api/items/${id}`, { method: "PATCH", headers, body: JSON.stringify({ labels: ["urgent"] }) }),
      );
      expect(removed.body.data.item.labels.map((label: { name: string }) => label.name)).toEqual(["urgent"]);
      expect(removed.body.data.history.map((entry: { field: string }) => entry.field)).toContain("label.removed");

      const cleared = await probe(fetch(`${url}/api/items/${id}`, { method: "PATCH", headers, body: JSON.stringify({ labels: [] }) }));
      expect(cleared.body.data.item.labels).toEqual([]);

      // Re-attach through the same editor path before exercising the filter.
      const reattached = await probe(
        fetch(`${url}/api/items/${id}`, { method: "PATCH", headers, body: JSON.stringify({ labels: ["urgent"] }) }),
      );
      expect(reattached.body.data.item.labels.map((label: { name: string }) => label.name)).toEqual(["urgent"]);

      // The label filter the URL hash round-trips must select by label name.
      const byLabel = await probe(fetch(`${url}/api/items?label=urgent&limit=100`, { headers: authHeader(aliceToken) }));
      expect(byLabel.body.data.map((row: { title: string }) => row.title)).toEqual(["labelled work"]);

      // A restored hash may name a label that no longer exists. Existing REST
      // semantics apply: an unknown label is a 404 (unlike an unknown
      // assignee, which is an empty 200). The list view therefore drops a
      // restored label it cannot resolve instead of dead-ending on an error.
      const unknownLabel = await probe(fetch(`${url}/api/items?label=deleted-label`, { headers: authHeader(aliceToken) }));
      expect(unknownLabel.status).toBe(404);
      expect(unknownLabel.body.error.code).toBe("NOT_FOUND");

      const invalidLabel = await probe(
        fetch(`${url}/api/items/${id}`, { method: "PATCH", headers, body: JSON.stringify({ labels: [""] }) }),
      );
      expect(invalidLabel.status).toBe(400);
    });
  });

});
