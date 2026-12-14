import { describe, expect, test } from "bun:test";
import { ancestorChain } from "../../../src/web/features/detail/activity/ancestorChain";
import { buildActivity } from "../../../src/web/features/detail/activity/buildActivity";
import { canEditComment } from "../../../src/web/features/detail/activity/canEditComment";
import { childProgress } from "../../../src/web/features/detail/activity/childProgress";
import { describeHistory } from "../../../src/web/features/detail/activity/describeHistory";
import { formatCalendarDay } from "../../../src/web/features/detail/activity/formatCalendarDay";
import { historySentence } from "../../../src/web/features/detail/activity/historySentence";
import type { DetailComment, DetailHistoryEntry } from "../../../src/web/features/detail/types";

function entry(field: string, oldValue: string | null, newValue: string | null, overrides: Partial<DetailHistoryEntry> = {}): DetailHistoryEntry {
  return { id: 1, actorName: "claude", field, oldValue, newValue, createdAt: "2026-12-01T10:00:00.000Z", ...overrides };
}

function comment(id: number, createdAt: string, authorId = 1): DetailComment {
  return { id, author: { id: authorId, name: `p${authorId}`, kind: "human" }, body: `comment ${id}`, createdAt, editedAt: null };
}

describe("describeHistory", () => {
  test("status, priority, and type read with their display labels", () => {
    const status = describeHistory(entry("status", "todo", "doing"));
    expect(status).toMatchObject({ kind: "status", verb: "changed status", from: "To do", to: "In progress", quiet: false });
    expect(historySentence("claude", status)).toBe("claude changed status from To do to In progress");
    expect(describeHistory(entry("priority", "2", "0"))).toMatchObject({ from: "Medium", to: "Urgent" });
    expect(describeHistory(entry("type", "task", "user_story"))).toMatchObject({ from: "Task", to: "User Story" });
  });

  test("the title change names the title", () => {
    const title = describeHistory(entry("title", "Old", "New"));
    expect(title.verb).toContain("title");
    expect(title).toMatchObject({ from: "Old", to: "New" });
  });

  test("due dates are formatted as calendar days and clearing is stated", () => {
    expect(describeHistory(entry("dueDate", null, "2026-12-24"))).toMatchObject({ kind: "due", verb: "set the due date to", from: null, to: formatCalendarDay("2026-12-24") });
    expect(describeHistory(entry("dueDate", "2026-12-24", null))).toMatchObject({ verb: "cleared the due date", to: null });
    const moved = describeHistory(entry("dueDate", "2026-12-24", "2027-01-02"));
    expect(moved.verb).toBe("changed the due date");
    expect(moved.to).toContain("2027");
  });

  test("a calendar day never shifts with the time zone", () => {
    expect(formatCalendarDay("2026-01-01")).toContain("2026");
    expect(formatCalendarDay("2026-01-01")).toMatch(/1/);
    expect(formatCalendarDay("not a date")).toBe("not a date");
  });

  test("estimates read in points, singular and plural", () => {
    expect(describeHistory(entry("estimate", null, "1"))).toMatchObject({ verb: "estimated", to: "1 point" });
    expect(describeHistory(entry("estimate", "3", "5"))).toMatchObject({ from: "3 points", to: "5 points" });
    expect(describeHistory(entry("estimate", "5", null))).toMatchObject({ verb: "cleared the estimate", from: "5 points", to: null });
  });

  test("assignee, parent, and labels describe the direction of the change", () => {
    expect(describeHistory(entry("assignee", "(unassigned)", "ada")).verb).toBe("assigned ada");
    expect(describeHistory(entry("assignee", "ada", "(unassigned)")).verb).toBe("unassigned ada");
    expect(describeHistory(entry("assignee", "ada", "grace"))).toMatchObject({ verb: "reassigned", from: "ada", to: "grace" });
    expect(describeHistory(entry("parent", "(none)", "#4 Epic"))).toMatchObject({ verb: "set the parent to", to: "#4 Epic" });
    expect(describeHistory(entry("parent", "#4 Epic", "(none)"))).toMatchObject({ verb: "removed the parent", from: "#4 Epic", to: null });
    expect(describeHistory(entry("label.added", null, "bug"))).toMatchObject({ kind: "label", verb: "added label", to: "bug" });
    expect(describeHistory(entry("label.removed", "bug", null))).toMatchObject({ verb: "removed label", from: "bug" });
  });

  test("relationship entries name the other item; malformed descriptors still read", () => {
    expect(describeHistory(entry("relationship.added", null, JSON.stringify({ name: "related", itemId: 9 }))).verb).toBe("linked related item #9");
    expect(describeHistory(entry("relationship.removed", JSON.stringify({ name: "predecessor", itemId: 3 }), null)).verb).toBe("removed predecessor #3");
    expect(describeHistory(entry("relationship.added", null, JSON.stringify({ name: "duplicate_of", itemId: 2 }))).verb).toBe("marked this a duplicate of #2");
    expect(describeHistory(entry("relationship.added", null, "{broken")).verb).toBe("added a link");
  });

  test("backlog reordering is quiet, creation and unknown fields still read", () => {
    expect(describeHistory(entry("backlogPosition", "1", "4")).quiet).toBe(true);
    expect(describeHistory(entry("created", null, null)).verb).toBe("created the item");
    expect(describeHistory(entry("mystery", "a", "b"))).toMatchObject({ kind: "other", verb: "changed mystery", from: "a", to: "b" });
    expect(describeHistory(entry("body", "", "text")).verb).toBe("added a description");
    expect(describeHistory(entry("body", "a", "b")).verb).toBe("updated the description");
  });
});

describe("buildActivity", () => {
  const history = [
    entry("created", null, null, { id: 1, createdAt: "2026-12-01T09:00:00.000Z" }),
    entry("backlogPosition", "1", "2", { id: 2, createdAt: "2026-12-01T09:30:00.000Z" }),
    entry("status", "todo", "doing", { id: 3, createdAt: "2026-12-01T11:00:00.000Z" }),
  ];
  const comments = [comment(10, "2026-12-01T10:00:00.000Z"), comment(11, "2026-12-01T12:00:00.000Z")];

  test("interleaves newest first and drops quiet entries", () => {
    const feed = buildActivity(comments, history, false);
    expect(feed.map((row) => row.key)).toEqual(["c11", "h3", "c10", "h1"]);
  });

  test("while older comments are hidden, older history is hidden too", () => {
    const feed = buildActivity(comments.slice(1), history, true);
    expect(feed.map((row) => row.key)).toEqual(["c11"]);
  });

  test("at the same instant the comment sits above the change it explains", () => {
    const at = "2026-12-01T12:00:00.000Z";
    const feed = buildActivity([comment(20, at)], [entry("status", "doing", "done", { id: 9, createdAt: at })], false);
    expect(feed.map((row) => row.key)).toEqual(["c20", "h9"]);
  });
});

describe("canEditComment", () => {
  test("only the author may edit or delete", () => {
    expect(canEditComment(comment(1, "2026-12-01T10:00:00.000Z", 5), 5)).toBe(true);
    expect(canEditComment(comment(1, "2026-12-01T10:00:00.000Z", 5), 6)).toBe(false);
    expect(canEditComment(comment(1, "2026-12-01T10:00:00.000Z", 5), null)).toBe(false);
    expect(canEditComment(comment(1, "2026-12-01T10:00:00.000Z", 5), undefined)).toBe(false);
  });
});

describe("childProgress", () => {
  test("counts done children and never rounds up to 100%", () => {
    expect(childProgress([])).toEqual({ done: 0, total: 0, percent: 0 });
    expect(childProgress([{ status: "done" }, { status: "doing" }, { status: "done" }])).toEqual({ done: 2, total: 3, percent: 66 });
    const many: { status: "done" | "todo" }[] = Array.from({ length: 199 }, () => ({ status: "done" }));
    many.push({ status: "todo" });
    expect(childProgress(many).percent).toBe(99);
  });
});

describe("ancestorChain", () => {
  test("walks parents furthest-first, bounded and cycle-safe", () => {
    const items = new Map([
      [1, { id: 1, parentId: null }],
      [2, { id: 2, parentId: 1 }],
      [3, { id: 3, parentId: 2 }],
    ]);
    expect(ancestorChain(items.get(3) ?? null, (id) => items.get(id)).map((item) => item.id)).toEqual([1, 2, 3]);
    expect(ancestorChain(null, (id) => items.get(id))).toEqual([]);
    const loop = new Map([[1, { id: 1, parentId: 2 }], [2, { id: 2, parentId: 1 }]]);
    expect(ancestorChain(loop.get(1) ?? null, (id) => loop.get(id)).map((item) => item.id)).toEqual([2, 1]);
    expect(ancestorChain(items.get(3) ?? null, (id) => items.get(id), 2).map((item) => item.id)).toEqual([2, 3]);
  });
});
