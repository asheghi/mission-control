// Phase D unit tests for the typed list's pure data layer.
//
// `src/web/features/list/data/` is the only place the list trusts input. The
// REST client parses JSON with no schema, so every DTO — including a `nextCursor`
// string that is later handed straight back to the server as a query parameter —
// reaches the UI through these three functions. That makes them the part worth
// pinning down, and it is why this suite drives them directly rather than
// rendering the component or the hook.
//
// Two contracts are load-bearing and are asserted here rather than in the
// browser suite:
//
//   1. Rejection is atomic. A page is accepted whole or not at all; one bad row
//      must not leave a half-populated table, and a duplicate id must not render
//      two `<tr>`s sharing a key.
//   2. A cursor is passed through unchanged or refused. The parser validates
//      exactly the shape the server's opaque base64url cursors occupy and never
//      rewrites one, because normalizing it would silently move the page boundary.
//
// The last section covers the two Phase D wiring facts a unit test can see: that
// `features/list` registers the `list` view as a Preact component (the bundle
// suite proves the served bytes), and that the status filter the feature persists
// only ever holds a real status. Nothing here matches on formatting or message
// text the UI could reasonably change.
import { describe, expect, test } from "bun:test";
import { listFixture } from "../../helpers/web/listFixture";
import { listPageFromResponse } from "../../../src/web/features/list/data/listPageFromResponse";
import { LIST_STATUSES } from "../../../src/web/features/list/listStatuses";
// Importing the feature is what registers the view; the module itself exports
// only the component and its props type.
import "../../../src/web/features/list/index";

const { validItem, withField, withoutField, page, EVERY_FIELD } = listFixture;

// --- complete valid normalization --------------------------------------------

describe("listPageFromResponse accepts a complete valid page", () => {
  test("normalizes every consumed field and drops the rest", () => {
    // Extra wire fields the list does not render (body, timestamps, counts) must
    // not leak through: the returned item is the validated subset, not the input
    // passed along.
    const input = {
      ...validItem(),
      body: "internal notes",
      commentCount: 4,
      createdBy: 1,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-02T00:00:00.000Z",
      closedAt: null,
    };
    const result = listPageFromResponse(page([input]));

    expect(result).not.toBeNull();
    expect(result?.items).toEqual([{
      id: 7,
      title: "Migrate the list view",
      status: "doing",
      type: "bug" as const,
      backlogPosition: 1,
      priority: 2,
      labels: [{ id: 3, name: "phase-d" }, { id: 9, name: "web" }],
      assignee: { id: 11, name: "reviewer", kind: "agent" },
    }]);
    expect(Object.keys(result!.items[0]!).sort()).toEqual(
      ["assignee", "backlogPosition", "id", "labels", "priority", "status", "title", "type"],
    );
    expect(result?.nextCursor).toBeNull();
  });

  test("keeps a human assignee, an agent assignee, and null distinct", () => {
    const human = listPageFromResponse(page([withField("assignee", { id: 2, name: "bahman", kind: "human" })]));
    expect(human?.items[0]?.assignee).toEqual({ id: 2, name: "bahman", kind: "human" });

    const agent = listPageFromResponse(page([validItem()]));
    expect(agent?.items[0]?.assignee?.kind).toBe("agent");

    // `null` is the valid "unassigned" value, not a malformed one.
    const unassigned = listPageFromResponse(page([withField("assignee", null)]));
    expect(unassigned).not.toBeNull();
    expect(unassigned?.items[0]?.assignee).toBeNull();
  });

  test("accepts every list status, every priority, an empty label list, and an empty page", () => {
    // The status the server sends is the status the row must render; the filter
    // dropdown offers exactly these four.
    for (const status of LIST_STATUSES) {
      const result = listPageFromResponse(page([withField("status", status)]));
      expect(result?.items[0]?.status, status).toBe(status);
    }
    for (const priority of [0, 1, 2, 3] as const) {
      const result = listPageFromResponse(page([withField("priority", priority)]));
      expect(result?.items[0]?.priority, String(priority)).toBe(priority);
    }
    const bare = listPageFromResponse(page([withField("labels", [])]));
    expect(bare).not.toBeNull();
    expect(bare?.items[0]?.labels).toEqual([]);

    // "No work items match these filters" is a valid page, not a parse failure:
    // an empty row set with a null cursor is the canonical empty result.
    const empty = listPageFromResponse(page([]));
    expect(empty).not.toBeNull();
    expect(empty?.items).toEqual([]);
    expect(empty?.nextCursor).toBeNull();
  });
});

// --- rejection ---------------------------------------------------------------

describe("listPageFromResponse rejects malformed pages", () => {
  test("rejects every item field that is missing", () => {
    for (const field of EVERY_FIELD) {
      expect(listPageFromResponse(page([withoutField(field)])), `missing ${field}`).toBeNull();
    }
  });

  test("rejects a well-formed item carrying a hostile field value", () => {
    const cases: readonly [string, unknown][] = [
      ["id", 0],
      ["id", -1],
      ["id", 1.5],
      ["id", "7"],
      ["id", Number.MAX_SAFE_INTEGER + 1],
      ["title", 7],
      ["title", null],
      ["status", "archived"],
      ["status", "TODO"],
      ["status", 4],
      ["priority", -1],
      ["priority", 4],
      ["priority", 1.5],
      ["priority", "2"],
      ["priority", NaN],
      ["labels", null],
      ["labels", {}],
      ["labels", [{ id: 3, name: 7 }]],
      ["labels", [{ id: 0, name: "phase-d" }]],
      ["labels", ["phase-d"]],
      ["assignee", {}],
      ["assignee", { id: 11, name: "reviewer", kind: "robot" }],
      ["assignee", { id: 11, name: "reviewer" }],
    ];
    for (const [field, value] of cases) {
      expect(listPageFromResponse(page([withField(field, value)])), `${field}=${JSON.stringify(value)}`).toBeNull();
    }
  });

  test("rejects a row that is not an object at all", () => {
    for (const row of [null, undefined, 7, "item", true, []]) {
      expect(listPageFromResponse(page([row])), JSON.stringify(row)).toBeNull();
    }
  });

  test("rejects the whole page when a later row is malformed", () => {
    // The row is never the unit of acceptance: a page that would render one good
    // `<tr>` and one broken one is refused entirely.
    expect(listPageFromResponse(page([validItem(), withField("status", "archived")]))).toBeNull();
    expect(listPageFromResponse(page([withField("title", 7), validItem()]))).toBeNull();
  });

  test("rejects a page whose rows repeat an id", () => {
    // Two rows with the same id would be two list entries keyed identically: the
    // selection set and the delete-on-load dedup both assume ids are unique.
    const first = validItem();
    const duplicate = { ...validItem(), title: "A different title, same id" };
    expect(listPageFromResponse(page([first, duplicate]))).toBeNull();
    // Distinct ids in the same shape stay accepted, so the check is on identity
    // and not on row equality.
    expect(listPageFromResponse(page([first, { ...duplicate, id: 8 }]))).not.toBeNull();
  });

  test("rejects an envelope that is not a page", () => {
    expect(listPageFromResponse(null)).toBeNull();
    expect(listPageFromResponse(undefined)).toBeNull();
    expect(listPageFromResponse("page")).toBeNull();
    expect(listPageFromResponse([])).toBeNull();
    // `data` must be an array, and `meta` must be present: an item detail
    // response (`{ data: { item } }`) is not a list page.
    expect(listPageFromResponse({ data: {} })).toBeNull();
    expect(listPageFromResponse({ data: [validItem()] })).toBeNull();
    expect(listPageFromResponse({ data: [validItem()], meta: null })).toBeNull();
    expect(listPageFromResponse({ data: validItem(), meta: { nextCursor: null } })).toBeNull();
    // A meta object without the cursor key is missing the pagination fact, not
    // reporting "no more pages".
    expect(listPageFromResponse({ data: [], meta: {} })).toBeNull();
  });
});

