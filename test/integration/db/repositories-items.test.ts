import { describe, expect, test } from "bun:test";
import { initializeDatabase } from "../../../src/db/database/initializeDatabase";
import { createComment } from "../../../src/db/repositories/comments/createComment";
import { deleteItem } from "../../../src/db/repositories/items/deleteItem";
import { getItemById } from "../../../src/db/repositories/items/getItemById";
import { getItemJoined } from "../../../src/db/repositories/items/getItemJoined";
import { listItems } from "../../../src/db/repositories/items/listItems";
import { myWork } from "../../../src/db/repositories/items/myWork";
import { updateItem } from "../../../src/db/repositories/items/updateItem";
import { createLabel } from "../../../src/db/repositories/labels/createLabel";
import { setItemLabels } from "../../../src/db/repositories/labels/setItemLabels";
import { replaceItemMentions } from "../../../src/db/repositories/mentions/replaceItemMentions";
import { withTempDataDir } from "../../helpers/withTempDataDir";
import { makeParticipant } from "../../helpers/db/makeParticipant";
import { makeItem } from "../../helpers/db/makeItem";

describe("item repository", () => {
  test("create, get, joined get with assignee and comment count", () => {
    withTempDataDir((dir) => {
      const db = initializeDatabase(dir);
      try {
        const human = makeParticipant(db, "alice");
        const agent = makeParticipant(db, "bot", "agent");
        const item = makeItem(db, human.id, { title: "T1", body: "B1", assigneeId: agent.id, priority: 3 });

        const plain = getItemById(db, item.id);
        expect(plain?.title).toBe("T1");
        expect(getItemById(db, 9999)).toBeNull();

        const joined = getItemJoined(db, item.id);
        expect(joined?.assignee_name).toBe("bot");
        expect(joined?.assignee_kind).toBe("agent");
        expect(joined?.comment_count).toBe(0);

        createComment(db, { itemId: item.id, authorId: human.id, body: "hello", createdAt: "2026-01-01T00:00:01.000Z" });
        expect(getItemJoined(db, item.id)?.comment_count).toBe(1);
      } finally {
        db.close();
      }
    });
  });

  test("list filters: status, assignee, unassigned, label, text search", () => {
    withTempDataDir((dir) => {
      const db = initializeDatabase(dir);
      try {
        const human = makeParticipant(db, "alice");
        const agent = makeParticipant(db, "bot", "agent");
        const bug = createLabel(db, { name: "bug", color: "#FF0000", createdAt: "2026-01-01T00:00:00.000Z" });

        const todoAssigned = makeItem(db, human.id, { title: "fix crash", updatedAt: "2026-01-01T00:00:01.000Z", assigneeId: agent.id });
        const todoUnassigned = makeItem(db, human.id, { title: "write docs", updatedAt: "2026-01-01T00:00:02.000Z" });
        const doneBug = makeItem(db, human.id, { title: "old bug", status: "done", updatedAt: "2026-01-01T00:00:03.000Z", closedAt: "2026-01-01T00:00:03.000Z" });
        setItemLabels(db, doneBug.id, [bug.id]);

        const all = listItems(db, { limit: 10 }).items;
        expect(all.map((i) => i.id)).toEqual([doneBug.id, todoUnassigned.id, todoAssigned.id]);

        expect(listItems(db, { limit: 10, statusIn: ["todo"] }).items.map((i) => i.id)).toEqual([
          todoUnassigned.id,
          todoAssigned.id,
        ]);
        expect(listItems(db, { limit: 10, assigneeId: agent.id }).items.map((i) => i.id)).toEqual([todoAssigned.id]);
        // Unassigned matches any status; doneBug (id 3) has no assignee either.
        expect(listItems(db, { limit: 10, unassigned: true }).items.map((i) => i.id)).toEqual([doneBug.id, todoUnassigned.id]);
        expect(listItems(db, { limit: 10, labelId: bug.id }).items.map((i) => i.id)).toEqual([doneBug.id]);

        expect(listItems(db, { limit: 10, q: "crash" }).items.map((i) => i.id)).toEqual([todoAssigned.id]);
        expect(listItems(db, { limit: 10, q: "%00%" }).items).toEqual([]);
        // Literal percent in the query still matches a title containing "100%".
        const pct = makeItem(db, human.id, { title: "100% done", updatedAt: "2026-01-01T00:00:04.000Z" });
        expect(listItems(db, { limit: 10, q: "0%" }).items.map((i) => i.id)).toEqual([pct.id]);
      } finally {
        db.close();
      }
    });
  });

  test("list pagination is deterministic and lossless across pages", () => {
    withTempDataDir((dir) => {
      const db = initializeDatabase(dir);
      try {
        const human = makeParticipant(db, "alice");
        // Same updated_at for two items exercises the id tiebreak.
        makeItem(db, human.id, { title: "a", updatedAt: "2026-01-01T00:00:01.000Z" });
        makeItem(db, human.id, { title: "b", updatedAt: "2026-01-01T00:00:02.000Z" });
        makeItem(db, human.id, { title: "c", updatedAt: "2026-01-01T00:00:02.000Z" });
        makeItem(db, human.id, { title: "d", updatedAt: "2026-01-01T00:00:03.000Z" });
        makeItem(db, human.id, { title: "e", updatedAt: "2026-01-01T00:00:04.000Z" });

        const seen: number[] = [];
        let cursor: string | null = null;
        for (let page = 0; page < 10; page += 1) {
          const result = listItems(db, { limit: 2, cursor });
          seen.push(...result.items.map((i) => i.id));
          if (result.nextCursor === null) break;
          cursor = result.nextCursor;
        }
        expect(seen).toHaveLength(5);
        expect(new Set(seen).size).toBe(5);

        const full = listItems(db, { limit: 10 }).items.map((i) => i.id);
        expect(seen).toEqual(full);
      } finally {
        db.close();
      }
    });
  });

  test("update applies partial changes including unassign and clear closedAt", () => {
    withTempDataDir((dir) => {
      const db = initializeDatabase(dir);
      try {
        const human = makeParticipant(db, "alice");
        const agent = makeParticipant(db, "bot", "agent");
        const item = makeItem(db, human.id, { assigneeId: agent.id });

        expect(updateItem(db, item.id, { title: "new", priority: 3, closedAt: "2026-01-02T00:00:00.000Z" }, "2026-01-02T00:00:00.000Z")).toBe(true);
        let row = getItemById(db, item.id);
        expect(row?.title).toBe("new");
        expect(row?.priority).toBe(3);
        expect(row?.closed_at).toBe("2026-01-02T00:00:00.000Z");
        expect(row?.updated_at).toBe("2026-01-02T00:00:00.000Z");

        expect(updateItem(db, item.id, { assigneeId: null }, "2026-01-03T00:00:00.000Z")).toBe(true);
        row = getItemById(db, item.id);
        expect(row?.assignee_id).toBeNull();
        expect(row?.title).toBe("new");

        expect(updateItem(db, 9999, { title: "x" }, "2026-01-03T00:00:00.000Z")).toBe(false);
      } finally {
        db.close();
      }
    });
  });

  test("my_work returns assigned or mentioned items deduplicated, open first", () => {
    withTempDataDir((dir) => {
      const db = initializeDatabase(dir);
      try {
        const human = makeParticipant(db, "alice");
        const agent = makeParticipant(db, "bot", "agent");

        const assigned = makeItem(db, human.id, { title: "assigned", assigneeId: agent.id, updatedAt: "2026-01-01T00:00:01.000Z" });
        const mentioned = makeItem(db, human.id, { title: "mentioned", body: "ping @bot", updatedAt: "2026-01-01T00:00:02.000Z" });
        replaceItemMentions(db, mentioned.id, [agent.id], "2026-01-01T00:00:02.000Z");
        const both = makeItem(db, human.id, { title: "both", assigneeId: agent.id, updatedAt: "2026-01-01T00:00:03.000Z" });
        replaceItemMentions(db, both.id, [agent.id], "2026-01-01T00:00:03.000Z");
        const doneAssigned = makeItem(db, human.id, {
          title: "finished",
          assigneeId: agent.id,
          status: "done",
          closedAt: "2026-01-01T00:00:04.000Z",
          updatedAt: "2026-01-01T00:00:04.000Z",
        });
        makeItem(db, human.id, { title: "unrelated", updatedAt: "2026-01-01T00:00:05.000Z" });

        const result = myWork(db, agent.id, { limit: 10 });
        // Open first (both, mentioned, assigned by updated_at DESC), then done.
        expect(result.items.map((i) => i.id)).toEqual([both.id, mentioned.id, assigned.id, doneAssigned.id]);
        expect(result.items).toHaveLength(4); // deduplicated by item id

        const byId = new Map(result.items.map((i) => [i.id, i]));
        expect(byId.get(both.id)?.assigned).toBe(1);
        expect(byId.get(both.id)?.mentioned).toBe(1);
        expect(byId.get(mentioned.id)?.assigned).toBe(0);
        expect(byId.get(mentioned.id)?.mentioned).toBe(1);
        expect(byId.get(assigned.id)?.assigned).toBe(1);
        expect(byId.get(assigned.id)?.mentioned).toBe(0);

        expect(myWork(db, agent.id, { limit: 10, status: "done" }).items.map((i) => i.id)).toEqual([doneAssigned.id]);
        expect(myWork(db, human.id, { limit: 10 }).items.map((i) => i.id)).toEqual([]);

        // my_work pagination over the same ordering.
        const page1 = myWork(db, agent.id, { limit: 2 });
        expect(page1.items.map((i) => i.id)).toEqual([both.id, mentioned.id]);
        expect(page1.nextCursor).not.toBeNull();
        const page2 = myWork(db, agent.id, { limit: 2, cursor: page1.nextCursor });
        expect(page2.items.map((i) => i.id)).toEqual([assigned.id, doneAssigned.id]);
      } finally {
        db.close();
      }
    });
  });

  test("delete removes the item and reports idempotence", () => {
    withTempDataDir((dir) => {
      const db = initializeDatabase(dir);
      try {
        const human = makeParticipant(db, "alice");
        const item = makeItem(db, human.id);
        expect(deleteItem(db, item.id)).toBe(true);
        expect(deleteItem(db, item.id)).toBe(false);
        expect(getItemById(db, item.id)).toBeNull();
      } finally {
        db.close();
      }
    });
  });
});
