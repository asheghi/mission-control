// Unit tests for the board's DTO normalization (src/web/features/board/data).
// Every DTO a transport can hand the board is validated here; a malformed row
// must be rejected whole rather than rendered with a hole.
import { describe, expect, test } from "bun:test";
import type { Priority, WorkStatus } from "../../../src/domain/types";
import { BOARD_STATUSES } from "../../../src/web/features/board/boardStatuses";
import { boardItem } from "../../../src/web/features/board/data/boardItem";
import { isWorkStatus } from "../../../src/web/features/board/data/isWorkStatus";
import { normalizeCommentCount } from "../../../src/web/features/board/data/normalizeCommentCount";
import { describeValue } from "../../helpers/web/describeValue";
import { boardFixture } from "../../helpers/web/boardFixture";

const { validItem, withField } = boardFixture;

// --- complete valid normalization --------------------------------------------

describe("boardItem accepts a complete valid DTO", () => {
  test("normalizes every consumed field, dropping the rest", () => {
    // Extra wire fields the board does not render must not leak through: the
    // returned object is the validated subset, not the input passed along.
    const input = {
      ...validItem(),
      body: "internal notes",
      createdBy: 1,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-02T00:00:00.000Z",
      closedAt: null,
    };
    const item = boardItem(input);

    expect(item).not.toBeNull();
    expect(item).toEqual({
      id: 7,
      title: "Ship the typed board",
      status: "doing" as WorkStatus,
      type: "user_story" as const,
      backlogPosition: 3,
      priority: 2 as Priority,
      labels: [{ id: 3, name: "phase-c" }, { id: 9, name: "web" }],
      commentCount: 4,
      assignee: { id: 11, name: "reviewer", kind: "agent" },
      dueDate: null,
      estimate: null,
    });
    // Only the consumed keys exist — no pass-through of unmapped wire fields.
    expect(Object.keys(item!).sort()).toEqual(
      ["assignee", "backlogPosition", "commentCount", "dueDate", "estimate", "id", "labels", "priority", "status", "title", "type"],
    );
  });

  test("keeps a human assignee and a null assignee distinct", () => {
    const human = boardItem(withField("assignee", { id: 2, name: "bahman", kind: "human" }));
    expect(human?.assignee).toEqual({ id: 2, name: "bahman", kind: "human" });

    // `null` is the valid "unassigned" value, not a malformed one.
    const unassigned = boardItem(withField("assignee", null));
    expect(unassigned).not.toBeNull();
    expect(unassigned?.assignee).toBeNull();
  });

  test("accepts every board status and every priority value", () => {
    for (const status of BOARD_STATUSES) {
      expect(isWorkStatus(status)).toBe(true);
      expect(boardItem(withField("status", status))?.status, status).toBe(status);
    }
    for (const priority of [0, 1, 2, 3] as const) {
      expect(boardItem(withField("priority", priority))?.priority, String(priority)).toBe(priority);
    }
  });

  test("reads planning fields and treats malformed or absent ones as unset", () => {
    expect(boardItem({ ...validItem(), dueDate: "2026-03-04", estimate: 5 })).toMatchObject({ dueDate: "2026-03-04", estimate: 5 });
    expect(boardItem({ ...validItem(), dueDate: "next week", estimate: -1 })).toMatchObject({ dueDate: null, estimate: null });
    expect(boardItem(validItem())).toMatchObject({ dueDate: null, estimate: null });
  });

  test("accepts an empty label list", () => {
    const item = boardItem(withField("labels", []));
    expect(item).not.toBeNull();
    expect(item?.labels).toEqual([]);
  });
});

// --- comment count clamping --------------------------------------------------

describe("normalizeCommentCount truncates and clamps", () => {
  test("truncates fractional counts toward zero", () => {
    // A count is rendered as text and as a boolean "has comments" chip, so a
    // fractional value must land on an integer rather than reach the DOM.
    for (const [input, expected] of [
      [4.9, 4],
      [4.4, 4],
      [0.7, 0],
      [-0.7, 0],
      [-4.2, 0],
    ] as const) {
      expect(normalizeCommentCount(input), String(input)).toBe(expected);
      expect(Number.isInteger(normalizeCommentCount(input)), String(input)).toBe(true);
    }
  });

  test("clamps negative counts to zero rather than rejecting them", () => {
    expect(normalizeCommentCount(-1)).toBe(0);
    expect(normalizeCommentCount(-1000)).toBe(0);
    expect(normalizeCommentCount(0)).toBe(0);
  });

  test("rejects every non-finite or non-numeric value", () => {
    // `NaN`, `Infinity`, and `-Infinity` are all numbers, and all of them would
    // render as "NaN comments" or a nonsense count, so they are rejected here
    // instead of being clamped to something arbitrary.
    for (const value of [NaN, Infinity, -Infinity, "4", null, undefined, {}, [], true, 4n]) {
      expect(normalizeCommentCount(value), describeValue(value)).toBeNull();
    }
  });

  test("a board item with an unclampable count is rejected outright", () => {
    // The clamp is a normalization, not a permission: a value outside it means
    // the payload is not the DTO the board understands.
    for (const value of [NaN, Infinity, "4", null, undefined, {}]) {
      expect(boardItem(withField("commentCount", value)), describeValue(value)).toBeNull();
    }
    // Values inside the clamp are normalized onto the item instead.
    expect(boardItem(withField("commentCount", 3.9))?.commentCount).toBe(3);
    expect(boardItem(withField("commentCount", -5))?.commentCount).toBe(0);
  });
});

