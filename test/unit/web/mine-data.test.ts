// The My work inbox's pure helpers: tab routing, grouping, and ordering.
import { describe, expect, test } from "bun:test";
import { compareMineRows } from "../../../src/web/features/mine/data/compareMineRows";
import { groupMineRows } from "../../../src/web/features/mine/data/groupMineRows";
import { mineHashForTab } from "../../../src/web/features/mine/data/mineHashForTab";
import { mineRowsFromResponse } from "../../../src/web/features/mine/data/mineRowsFromResponse";
import { mineTabCounts } from "../../../src/web/features/mine/data/mineTabCounts";
import { mineTabFromHash } from "../../../src/web/features/mine/data/mineTabFromHash";
import type { MineRow } from "../../../src/web/features/mine/types";
import type { TableItem } from "../../../src/web/features/list/types";

function row(id: number, patch: Partial<TableItem> = {}, reasons: Partial<MineRow> = {}): MineRow {
  const item: TableItem = {
    id, title: `item ${id}`, status: "todo", type: "task", backlogPosition: 0, priority: 2, assignee: null, labels: [],
    dueDate: null, estimate: null, createdAt: null, updatedAt: "2026-12-01T00:00:00.000Z", closedAt: null, ...patch,
  };
  return { item, assigned: true, mentioned: false, ...reasons };
}

const TODAY = "2026-12-13";

describe("mine tabs", () => {
  test("hash ↔ tab", () => {
    expect(mineTabFromHash("#/mine")).toBe("open");
    expect(mineTabFromHash("#/mine?status=done")).toBe("done");
    expect(mineTabFromHash("#/mine?status=all")).toBe("all");
    expect(mineTabFromHash("#/mine?status=todo")).toBe("open");
    expect(mineHashForTab("open")).toBe("#/mine");
    expect(mineHashForTab("done")).toBe("#/mine?status=done");
  });

  test("counts", () => {
    expect(mineTabCounts([row(1), row(2, { status: "done" }), row(3, { status: "blocked" })])).toEqual({ open: 2, done: 1, all: 3 });
  });
});

describe("grouping and order", () => {
  test("open groups are in progress, blocked, to do; empty groups are dropped", () => {
    const groups = groupMineRows([row(1), row(2, { status: "doing" }), row(3, { status: "done" })], "open", TODAY);
    expect(groups.map((group) => group.status)).toEqual(["doing", "todo"]);
    expect(groupMineRows([row(3, { status: "done" })], "all", TODAY).map((group) => group.status)).toEqual(["done"]);
  });

  test("overdue first, then priority, then nearest due date, then most recently updated", () => {
    const rows = [
      row(1, { priority: 0 }),
      row(2, { priority: 3, dueDate: "2026-12-01" }), // overdue
      row(3, { priority: 1, dueDate: "2026-12-20" }),
      row(4, { priority: 1, dueDate: "2026-12-15" }),
      row(5, { priority: 1, updatedAt: "2026-12-05T00:00:00.000Z" }),
      row(6, { priority: 1 }),
    ];
    const sorted = [...rows].sort((a, b) => compareMineRows(a, b, TODAY)).map((entry) => entry.item.id);
    expect(sorted).toEqual([2, 1, 4, 3, 5, 6]);
  });

  test("done work is never overdue and sorts by most recently closed", () => {
    const rows = [
      row(1, { status: "done", dueDate: "2026-01-01", closedAt: "2026-12-01T00:00:00.000Z" }),
      row(2, { status: "done", closedAt: "2026-12-10T00:00:00.000Z" }),
    ];
    expect(groupMineRows(rows, "done", TODAY)[0]?.rows.map((entry) => entry.item.id)).toEqual([2, 1]);
  });
});

describe("mineRowsFromResponse", () => {
  const item = { id: 4, title: "t", status: "todo", type: "bug", backlogPosition: 0, priority: 1, labels: [], assignee: null, dueDate: "2026-12-01", estimate: 2 };
  test("keeps reasons and planning fields", () => {
    const page = mineRowsFromResponse({ data: [{ item, assigned: false, mentioned: true }], meta: { nextCursor: null } });
    expect(page?.rows[0]).toMatchObject({ assigned: false, mentioned: true, item: { id: 4, dueDate: "2026-12-01", estimate: 2 } });
  });
  test("rejects a malformed planning field", () => {
    expect(mineRowsFromResponse({ data: [{ item: { ...item, estimate: "2" }, assigned: true, mentioned: false }], meta: { nextCursor: null } })).toBeNull();
  });
});
