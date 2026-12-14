// Task 6 contract tests: WorkboardService items only — no HTTP or MCP imports.
import { describe, expect, test } from "bun:test";
import { ConflictError } from "../../src/domain/errors/ConflictError";
import { NotFoundError } from "../../src/domain/errors/NotFoundError";
import { ValidationError } from "../../src/domain/errors/ValidationError";
import { withServiceFixture as withFixture } from "../helpers/withServiceFixture";

describe("WorkboardService items", () => {
  test("createItem records creator, mentions, labels, and created history", () => {
    withFixture(({ service, alice, agent }) => {
      service.createLabel(alice, { name: "bug", color: "#FF0000" });
      const detail = service.createItem(alice, {
        title: "Fix the parser",
        body: "It crashes. ping @bot",
        priority: 3,
        assigneeId: agent.participantId,
        labels: ["bug"],
      });

      expect(detail.item.title).toBe("Fix the parser");
      expect(detail.item.status).toBe("todo");
      expect(detail.item.priority).toBe(3);
      expect(detail.item.assignee?.id).toBe(agent.participantId);
      expect(detail.item.createdBy).toBe(alice.participantId);
      expect(detail.item.labels.map((l) => l.name)).toEqual(["bug"]);
      expect(detail.item.commentCount).toBe(0);
      expect(detail.history.map((h) => h.field)).toEqual(["created"]);
      expect(detail.history[0]?.actorId).toBe(alice.participantId);

      const work = service.myWork(agent, {});
      expect(work.items).toHaveLength(1);
      expect(work.items[0]?.assigned).toBe(true);
      expect(work.items[0]?.mentioned).toBe(true);
    });
  });

  test("createItem rejects unknown assignees, labels, and spoofed actor fields", () => {
    withFixture(({ service, alice }) => {
      expect(() => service.createItem(alice, { title: "x", assigneeId: 999 })).toThrow(NotFoundError);
      expect(() => service.createItem(alice, { title: "x", labels: ["missing"] })).toThrow(NotFoundError);
      expect(() => service.createItem(alice, { title: "x", createdBy: 999 })).toThrow(ValidationError);
      expect(() => service.createItem(alice, { title: "x", actor: "hax" })).toThrow(ValidationError);
    });
  });

  test("updateItem rejects unknown assignees instead of relying on the FK constraint", () => {
    withFixture(({ service, alice }) => {
      const created = service.createItem(alice, { title: "x" });
      expect(() => service.updateItem(alice, created.item.id, { assigneeId: 999 })).toThrow(NotFoundError);
      // Unassigning still works, and no history/timestamp churn leaks the
      // failed attempt.
      expect(service.updateItem(alice, created.item.id, { assigneeId: null }).item.assignee).toBeNull();
    });
  });

  test("updateItem applies only supplied fields and records diffs", () => {
    withFixture(({ service, alice, agent }) => {
      const created = service.createItem(alice, { title: "Original", body: "b", priority: 2 });
      const itemId = created.item.id;

      const first = service.updateItem(alice, itemId, { title: "Renamed", status: "doing", priority: 1 });
      expect(first.changedFields).toEqual(["title", "status", "priority"]);
      expect(first.item.title).toBe("Renamed");
      expect(first.item.body).toBe("b");
      expect(first.item.priority).toBe(1);
      expect(first.item.closedAt).toBeNull();
      expect(first.history.map((h) => h.field)).toEqual(["created", "title", "status", "priority"]);

      const done = service.updateItem(alice, itemId, { status: "done" });
      expect(done.item.closedAt).not.toBeNull();
      const reopened = service.updateItem(alice, itemId, { status: "doing" });
      expect(reopened.item.closedAt).toBeNull();

      const assigned = service.updateItem(alice, itemId, { assigneeId: agent.participantId });
      const assigneeEntry = assigned.history.find((h) => h.field === "assignee");
      expect(assigneeEntry?.oldValue).toBe("(unassigned)");
      expect(assigneeEntry?.newValue).toBe("bot");

      const unassigned = service.updateItem(alice, itemId, { assigneeId: null });
      const unassignEntry = unassigned.history.filter((h) => h.field === "assignee").pop();
      expect(unassignEntry?.newValue).toBe("(unassigned)");
    });
  });

  test("no-op update writes no history and does not churn the timestamp", () => {
    withFixture(({ service, alice }) => {
      const created = service.createItem(alice, { title: "Same" });
      const before = created.item.updatedAt;
      const historyBefore = created.history.length;

      const result = service.updateItem(alice, created.item.id, { title: "Same", priority: 2 });
      expect(result.changedFields).toEqual([]);
      expect(result.item.updatedAt).toBe(before);
      expect(result.history).toHaveLength(historyBefore);
    });
  });

  test("label replacement writes one history event per add and per remove", () => {
    withFixture(({ service, alice }) => {
      service.createLabel(alice, { name: "bug", color: "#FF0000" });
      service.createLabel(alice, { name: "docs", color: "#00FF00" });
      const created = service.createItem(alice, { title: "Labeled", labels: ["bug"] });
      const itemId = created.item.id;

      const added = service.updateItem(alice, itemId, { labels: ["bug", "docs"] });
      expect(added.changedFields).toContain("labels");
      expect(added.history.filter((h) => h.field === "label.added").map((h) => h.newValue)).toEqual(["docs"]);

      const removed = service.updateItem(alice, itemId, { labels: [] });
      expect(removed.history.filter((h) => h.field === "label.removed").map((h) => h.oldValue)).toEqual(["bug", "docs"]);
      expect(removed.item.labels).toEqual([]);
    });
  });

  test("addComment stores author, resolves mentions, and bumps activity", () => {
    withFixture(({ service, alice, agent }) => {
      const created = service.createItem(alice, { title: "Task" });
      const updatedAtBefore = created.item.updatedAt;

      const result = service.addComment(agent, created.item.id, { body: "On it. cc @alice" });
      expect(result.comment.author.id).toBe(agent.participantId);
      expect(result.comment.body).toBe("On it. cc @alice");
      expect(result.mentionedParticipants.map((p) => p.name)).toEqual(["alice"]);

      const detail = service.getItem(agent, created.item.id);
      expect(detail.comments).toHaveLength(1);
      expect(detail.item.updatedAt).not.toBe(updatedAtBefore);
      expect(detail.history).toHaveLength(1); // only "created"

      // Comment mentions surface in the mentioned participant's my_work.
      const work = service.myWork(alice, {});
      expect(work.items.map((w) => w.item.id)).toContain(created.item.id);
      expect(work.items.find((w) => w.item.id === created.item.id)?.mentioned).toBe(true);

      expect(() => service.addComment(agent, created.item.id, { body: "   " })).toThrow(ValidationError);
      expect(() => service.addComment(agent, 999, { body: "hi" })).toThrow(NotFoundError);
    });
  });

  test("creates, reparents, detaches, and protects sub-task relationships", () => {
    withFixture(({ service, alice }) => {
      const parent = service.createItem(alice, { title: "Parent" });
      const child = service.createItem(alice, { title: "Child", parentId: parent.item.id });

      expect(child.item.parentId).toBe(parent.item.id);
      expect(child.parent?.id).toBe(parent.item.id);
      expect(service.getItem(alice, parent.item.id).children.map((item) => item.id)).toEqual([child.item.id]);
      expect(() => service.updateItem(alice, parent.item.id, { parentId: child.item.id })).toThrow(ValidationError);
      expect(() => service.updateItem(alice, child.item.id, { parentId: child.item.id })).toThrow(ValidationError);
      expect(() => service.createItem(alice, { title: "Orphan", parentId: 999 })).toThrow(NotFoundError);

      expect(() => service.updateItem(alice, child.item.id, { parentId: null })).toThrow(ValidationError);
      const detached = service.updateItem(alice, child.item.id, { type: "user_story", parentId: null });
      expect(detached.item.type).toBe("user_story");
      expect(detached.item.parentId).toBeNull();
      expect(detached.parent).toBeNull();
      expect(detached.history.some((entry) => entry.field === "parent")).toBe(true);
      expect(service.getItem(alice, parent.item.id).children).toEqual([]);
    });
  });

  test("enforces work-item types and Task parent rules", () => {
    withFixture(({ service, alice }) => {
      const feature = service.createItem(alice, { title: "Feature", type: "feature" });
      const story = service.createItem(alice, { title: "Story", type: "user_story", parentId: feature.item.id });
      const bug = service.createItem(alice, { title: "Bug", type: "bug" });
      const task = service.createItem(alice, { title: "Task", type: "task", parentId: story.item.id });

      expect([feature.item.type, story.item.type, bug.item.type, task.item.type]).toEqual([
        "feature", "user_story", "bug", "task",
      ]);
      expect(() => service.createItem(alice, { title: "Orphan task", type: "task" })).toThrow(ValidationError);
      expect(() => service.updateItem(alice, bug.item.id, { type: "task" })).toThrow(ValidationError);
      const converted = service.updateItem(alice, bug.item.id, { type: "task", parentId: story.item.id });
      expect(converted.item.type).toBe("task");
      expect(converted.item.parentId).toBe(story.item.id);
      expect(service.listItems(alice, { type: "task" }).items.map((item) => item.id).sort()).toEqual([
        task.item.id, bug.item.id,
      ].sort());
    });
  });

  test("creates, reads, and removes core relationship types", () => {
    withFixture(({ service, alice }) => {
      const a = service.createItem(alice, { title: "A" });
      const b = service.createItem(alice, { title: "B" });
      const c = service.createItem(alice, { title: "C" });

      service.createRelationship(alice, a.item.id, { name: "related", itemId: b.item.id });
      service.createRelationship(alice, a.item.id, { name: "successor", itemId: c.item.id });
      service.createRelationship(alice, b.item.id, { name: "duplicate_of", itemId: c.item.id });

      const aDetail = service.getItem(alice, a.item.id);
      expect(aDetail.related.map((entry) => entry.item.id)).toEqual([b.item.id]);
      expect(aDetail.successors.map((entry) => entry.item.id)).toEqual([c.item.id]);
      expect(service.getItem(alice, c.item.id).predecessors.map((entry) => entry.item.id)).toEqual([a.item.id]);
      expect(service.getItem(alice, b.item.id).duplicateOf?.item.id).toBe(c.item.id);
      expect(service.getItem(alice, c.item.id).duplicates.map((entry) => entry.item.id)).toEqual([b.item.id]);

      const relationId = aDetail.related[0]!.id;
      const afterDelete = service.deleteRelationship(alice, a.item.id, { relationshipId: relationId });
      expect(afterDelete.related).toEqual([]);
      expect(service.getItem(alice, b.item.id).related).toEqual([]);
      expect(afterDelete.history.some((entry) => entry.field === "relationship.removed")).toBe(true);
      expect(() => service.createRelationship(alice, c.item.id, { name: "successor", itemId: a.item.id })).toThrow(ConflictError);
    });
  });

  test("lists and reorders more than 100 unfinished backlog items", () => {
    withFixture(({ service, alice }) => {
      const ids: number[] = [];
      for (let index = 0; index < 105; index += 1) {
        ids.push(service.createItem(alice, { title: `Item ${index}` }).item.id);
      }
      const moved = service.reorderItem(alice, ids[104]!, { parentId: null, beforeId: ids[0] });
      expect(moved.backlogPosition).toBe(0);
      const backlog = service.listBacklog(alice);
      expect(backlog).toHaveLength(105);
      expect(backlog[0]?.id).toBe(ids[104]!);
    });
  });

  test("deleteItem rejects parents with children", () => {
    withFixture(({ service, alice }) => {
      const parent = service.createItem(alice, { title: "Parent" });
      service.createItem(alice, { title: "Child", parentId: parent.item.id });
      expect(() => service.deleteItem(alice, parent.item.id)).toThrow(ConflictError);
    });
  });

  test("deleteItem removes the item; further access is not found", () => {
    withFixture(({ service, alice }) => {
      const created = service.createItem(alice, { title: "Doomed" });
      service.deleteItem(alice, created.item.id);
      expect(() => service.getItem(alice, created.item.id)).toThrow(NotFoundError);
      expect(() => service.deleteItem(alice, created.item.id)).toThrow(NotFoundError);
      expect(() => service.updateItem(alice, created.item.id, { title: "x" })).toThrow(NotFoundError);
    });
  });

  test("listItems filters by label name, status, text, and paginates", () => {
    withFixture(({ service, alice }) => {
      service.createLabel(alice, { name: "bug", color: "#FF0000" });
      service.createItem(alice, { title: "one", labels: ["bug"] });
      service.createItem(alice, { title: "two" });
      const three = service.createItem(alice, { title: "three" });
      service.updateItem(alice, three.item.id, { status: "doing" });

      expect(service.listItems(alice, { labelName: "bug" }).items.map((i) => i.title)).toEqual(["one"]);
      expect(service.listItems(alice, { status: "doing" }).items.map((i) => i.title)).toEqual(["three"]);
      expect(service.listItems(alice, { q: "tw" }).items.map((i) => i.title)).toEqual(["two"]);

      const page1 = service.listItems(alice, { limit: 2 });
      expect(page1.items).toHaveLength(2);
      expect(page1.nextCursor).not.toBeNull();
      const page2 = service.listItems(
        alice,
        page1.nextCursor ? { limit: 2, cursor: page1.nextCursor } : { limit: 2 },
      );
      expect([...page1.items, ...page2.items].map((i) => i.title).sort()).toEqual(["one", "three", "two"]);
      expect(page2.nextCursor).toBeNull();
    });
  });
});
