// Unit tests for the board's DTO normalization (src/web/features/board/data).
// Every DTO a transport can hand the board is validated here; a malformed row
// must be rejected whole rather than rendered with a hole.
import { describe, expect, test } from "bun:test";
import { boardItem } from "../../../src/web/features/board/data/boardItem";
import { boardItemFromResponse } from "../../../src/web/features/board/data/boardItemFromResponse";
import { boardItemsFromResponse } from "../../../src/web/features/board/data/boardItemsFromResponse";
import { isWorkStatus } from "../../../src/web/features/board/data/isWorkStatus";
import { describeValue } from "../../helpers/web/describeValue";
import { boardFixture } from "../../helpers/web/boardFixture";

const { validItem, withField, withoutField, EVERY_FIELD } = boardFixture;

// --- malformed consumed fields -----------------------------------------------

describe("boardItem rejects malformed consumed fields", () => {
  test("rejects a malformed id", () => {
    for (const value of [0, -1, -7, 1.5, 2.0000001, NaN, Infinity, "7", "abc", "", null, undefined, {}, [], true]) {
      expect(boardItem(withField("id", value)), `id=${describeValue(value)}`).toBeNull();
    }
    // Beyond Number.MAX_SAFE_INTEGER an id cannot round-trip through JSON, so it
    // is not an id the board can address — `data-id` would silently change.
    expect(boardItem(withField("id", Number.MAX_SAFE_INTEGER + 1))).toBeNull();
    expect(boardItem(withField("id", 1))?.id).toBe(1);
  });

  test("rejects a malformed title", () => {
    for (const value of [null, undefined, 7, {}, [], true, ["title"]]) {
      expect(boardItem(withField("title", value)), `title=${describeValue(value)}`).toBeNull();
    }
    // An empty title is valid at this layer: the composer, not the board's
    // normalization, owns the "must not be blank" rule.
    expect(boardItem(withField("title", ""))?.title).toBe("");
  });

  test("rejects a malformed status", () => {
    for (const value of ["archived", "TODO", "Doing", "", null, undefined, 1, {}, [], true]) {
      expect(boardItem(withField("status", value)), `status=${describeValue(value)}`).toBeNull();
    }
    expect(isWorkStatus("archived")).toBe(false);
    expect(isWorkStatus(1)).toBe(false);
    expect(isWorkStatus(null)).toBe(false);
  });

  test("rejects a malformed priority", () => {
    for (const value of [-1, 4, 3.5, 0.5, NaN, Infinity, "2", null, undefined, {}, [], true]) {
      expect(boardItem(withField("priority", value)), `priority=${describeValue(value)}`).toBeNull();
    }
  });

  test("rejects a malformed label list", () => {
    for (const value of [
      null,
      undefined,
      {},
      "labels",
      7,
      [{ id: 3, name: "ok" }, null],
      [{ id: 3, name: "ok" }, { id: 0, name: "zero" }],
      [{ id: 3, name: "ok" }, { id: -1, name: "negative" }],
      [{ id: 3, name: "ok" }, { id: 1.5, name: "fractional" }],
      [{ id: 3, name: "ok" }, { id: "4", name: "string id" }],
      [{ id: 3, name: "ok" }, { id: 4 }],
      [{ id: 3, name: "ok" }, { id: 4, name: 9 }],
      [{ id: 3, name: "ok" }, { name: "no id" }],
      [{ id: 3, name: "ok" }, ["not", "a", "label"]],
    ]) {
      expect(boardItem(withField("labels", value)), `labels=${JSON.stringify(value)}`).toBeNull();
    }
  });

  test("rejects a malformed assignee", () => {
    for (const value of [
      undefined,
      {},
      "assignee",
      7,
      { id: 11, name: "reviewer" },
      { id: 11, name: "reviewer", kind: "robot" },
      { id: 11, name: "reviewer", kind: "HUMAN" },
      { id: 11, name: "reviewer", kind: null },
      { id: 0, name: "reviewer", kind: "human" },
      { id: -2, name: "reviewer", kind: "human" },
      { id: 1.5, name: "reviewer", kind: "human" },
      { id: "11", name: "reviewer", kind: "human" },
      { id: 11, name: 42, kind: "human" },
      { id: 11, kind: "human" },
      ["not", "an", "assignee"],
    ]) {
      expect(boardItem(withField("assignee", value)), `assignee=${JSON.stringify(value)}`).toBeNull();
    }
  });

  test("rejects a payload that is not an object at all", () => {
    for (const value of [null, undefined, 7, "item", true, [], [validItem()], () => validItem()]) {
      expect(boardItem(value), describeValue(value)).toBeNull();
    }
    // An array is an object in JavaScript but never an item; `isRecord` must
    // exclude it before any field is read.
    expect(boardItem([validItem()])).toBeNull();
  });

  test("rejects every missing consumed field", () => {
    // A partial DTO must fail as a whole rather than rendering with a hole. The
    // board reads all seven of these unconditionally.
    for (const field of EVERY_FIELD) {
      expect(boardItem(withoutField(field)), `missing ${field}`).toBeNull();
    }
    expect(Object.keys(validItem()).every((key) => (EVERY_FIELD as readonly string[]).includes(key))).toBe(true);
  });
});

// --- response envelopes ------------------------------------------------------

describe("board response envelopes", () => {
  test("boardItemFromResponse unwraps { data: { item } }", () => {
    const item = boardItemFromResponse({ data: { item: validItem() } });
    expect(item?.id).toBe(7);
    // The envelope itself may carry other keys; only `data.item` is consumed.
    expect(boardItemFromResponse({ data: { item: validItem() }, meta: { page: 1 } })?.id).toBe(7);
  });

  test("boardItemFromResponse rejects malformed envelopes and items", () => {
    for (const response of [
      null,
      undefined,
      validItem(),
      [validItem()],
      {},
      { data: null },
      { data: [] },
      { data: "item" },
      { data: {} },
      { data: { item: null } },
      { data: { item: 7 } },
      { data: { item: withoutField("status") } },
      { data: { item: withField("id", -1) } },
    ]) {
      expect(boardItemFromResponse(response), describeValue(response)).toBeNull();
    }
  });

  test("boardItemsFromResponse accepts a complete list, including an empty one", () => {
    const items = boardItemsFromResponse({ data: [validItem(), withField("id", 8), withField("id", 9)] });
    expect(items?.map((item) => item.id)).toEqual([7, 8, 9]);
    // An empty board is a valid board, not a failed load.
    expect(boardItemsFromResponse({ data: [] })).toEqual([]);
  });

  test("boardItemsFromResponse rejects a partial list atomically", () => {
    // The board replaces its canonical item set with this result in one step.
    // If a single malformed row were skipped, the board would silently show an
    // incomplete board as if it were the whole board — and, worse, a row that
    // vanished this way is indistinguishable from a deleted item. So one bad
    // row must reject the entire list, and must reject it as `null` rather than
    // as an empty array.
    const badRows: unknown[] = [
      null,
      7,
      "item",
      {},
      { ...validItem(), status: "archived" },
      { ...validItem(), id: 0 },
      { ...validItem(), priority: 9 },
      { ...validItem(), labels: null },
      { ...validItem(), assignee: { id: 1, name: "n", kind: "robot" } },
      { ...validItem(), commentCount: "3" },
    ];
    for (const bad of badRows) {
      const items = boardItemsFromResponse({ data: [validItem(), bad, withField("id", 9)] });
      expect(items, `bad row ${JSON.stringify(bad)}`).toBeNull();
    }
    // The same malformed row in the first or last position is equally fatal:
    // no ordering makes a partial list acceptable.
    const malformed = { ...validItem(), status: "nope" };
    expect(boardItemsFromResponse({ data: [malformed, validItem()] })).toBeNull();
    expect(boardItemsFromResponse({ data: [validItem(), malformed] })).toBeNull();
  });

  test("boardItemsFromResponse rejects malformed envelopes", () => {
    for (const response of [
      null,
      undefined,
      [validItem()],
      validItem(),
      {},
      { data: null },
      { data: {} },
      { data: { items: [validItem()] } },
      { data: "items" },
      { items: [validItem()] },
    ]) {
      expect(boardItemsFromResponse(response), describeValue(response)).toBeNull();
    }
  });
});

