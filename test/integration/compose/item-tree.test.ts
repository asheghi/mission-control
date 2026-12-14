// POST /api/items/tree: a reviewed draft becomes real items, all or nothing.
import { describe, expect, test } from "bun:test";
import { authHeader } from "../../helpers/api/authHeader";
import { probe } from "../../helpers/api/probe";
import { withApi } from "../../helpers/api/withApi";

const post = (url: string, token: string, body: unknown) =>
  probe(fetch(`${url}/api/items/tree`, {
    method: "POST",
    headers: { ...authHeader(token), "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }));

describe("POST /api/items/tree", () => {
  test("creates a nested tree in order, with labels, under the root", async () => {
    await withApi(async ({ url, aliceToken, service, alice }) => {
      service.createLabel(alice, { name: "backend", color: "#336699" });
      const created = await post(url, aliceToken, {
        items: [
          { title: "Export", type: "feature", children: [
            { title: "API", type: "user_story", labels: ["backend"], children: [{ title: "Serializer", type: "task", estimate: 3 }] },
            { title: "Button", type: "user_story", priority: 1 },
          ] },
          { title: "Broken link", type: "bug" },
        ],
      });
      expect(created.status).toBe(201);
      const data = created.body.data as unknown as { rootIds: number[]; items: { id: number; parentId: number | null; title: string }[] };
      expect(data.items.map((item) => item.title)).toEqual(["Export", "API", "Serializer", "Button", "Broken link"]);
      expect(data.rootIds).toHaveLength(2);
      const byTitle = new Map(data.items.map((item) => [item.title, item]));
      expect(byTitle.get("API")?.parentId).toBe(byTitle.get("Export")?.id ?? -1);
      expect(byTitle.get("Serializer")?.parentId).toBe(byTitle.get("API")?.id ?? -1);

      // Backlog order is the order the tree was given in.
      const backlogTitles = service.listBacklog(alice).map((item) => item.title);
      expect(backlogTitles.filter((title) => title === "API" || title === "Button")).toEqual(["API", "Button"]);
      expect(backlogTitles.filter((title) => title === "Export" || title === "Broken link")).toEqual(["Export", "Broken link"]);
      const api = service.getItem(alice, byTitle.get("API")?.id ?? 0);
      expect(api.item.labels.map((label) => label.name)).toEqual(["backend"]);
      expect(service.getItem(alice, byTitle.get("Serializer")?.id ?? 0).item.estimate).toBe(3);
    });
  });

  test("goes under an existing parent, where top-level tasks are allowed", async () => {
    await withApi(async ({ url, aliceToken, service, alice }) => {
      const parent = service.createItem(alice, { title: "Story", type: "user_story" }).item.id;
      const created = await post(url, aliceToken, { parentId: parent, items: [{ title: "Step 1", type: "task" }, { title: "Step 2", type: "task" }] });
      expect(created.status).toBe(201);
      const steps = service.listBacklog(alice).filter((item) => item.parentId === parent).map((item) => item.title);
      expect(steps).toEqual(["Step 1", "Step 2"]);
    });
  });

  test("one bad item rolls the whole tree back", async () => {
    await withApi(async ({ url, aliceToken, service, alice }) => {
      const before = service.listItems(alice).items.length;
      const unknownLabel = await post(url, aliceToken, {
        items: [{ title: "Good", type: "feature", children: [{ title: "Bad", type: "task", labels: ["missing"] }] }],
      });
      expect(unknownLabel.status).toBe(404);
      const rootTask = await post(url, aliceToken, { items: [{ title: "Fine", type: "bug" }, { title: "Orphan", type: "task" }] });
      expect(rootTask.status).toBe(400);
      expect(service.listItems(alice).items.length).toBe(before);
    });
  });

  test("enforces size and depth limits", async () => {
    await withApi(async ({ url, aliceToken }) => {
      const many = Array.from({ length: 51 }, (_, index) => ({ title: `Item ${String(index)}`, type: "bug" }));
      expect((await post(url, aliceToken, { items: many })).status).toBe(400);
      const deep = { title: "1", type: "feature", children: [{ title: "2", type: "feature", children: [{ title: "3", type: "feature", children: [{ title: "4", type: "task" }] }] }] };
      expect((await post(url, aliceToken, { items: [deep] })).status).toBe(400);
      expect((await post(url, aliceToken, { items: [] })).status).toBe(400);
    });
  });
});
