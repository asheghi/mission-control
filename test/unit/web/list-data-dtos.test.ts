// Unit tests for the list's other validated DTOs (participants, labels), the
// `list` view registration, and the shared status vocabulary.
import { describe, expect, test } from "bun:test";
import { listFixture } from "../../helpers/web/listFixture";
import { labelsFromResponse } from "../../../src/web/features/list/data/labelsFromResponse";
import { listPageFromResponse } from "../../../src/web/features/list/data/listPageFromResponse";
import { participantsFromResponse } from "../../../src/web/features/list/data/participantsFromResponse";
import { LIST_STATUSES } from "../../../src/web/features/list/listStatuses";
import type { ListItem, ListParticipant } from "../../../src/web/features/list/types";
import { views } from "../../../src/web/views/views";
// Importing the feature is what registers the view; the module itself exports
// only the component and its props type.
import "../../../src/web/features/list/index";

const { validItem, page } = listFixture;

// --- the other two list DTOs -------------------------------------------------

describe("filter-option DTOs accept only complete rows", () => {
  test("participantsFromResponse normalizes a complete set", () => {
    // Annotating the fixture with the real DTO type is part of the assertion: the
    // parser's output must be assignable to `ListParticipant`, so a `kind` that
    // widened to plain `string` would fail to compile here.
    const rows: readonly ListParticipant[] = [
      { id: 1, name: "bahman", kind: "human" },
      { id: 11, name: "reviewer", kind: "agent" },
    ];
    expect(participantsFromResponse({ data: rows })).toEqual(rows);
    expect(participantsFromResponse({ data: [] })).toEqual([]);
  });

  test("participantsFromResponse rejects a malformed participant", () => {
    const cases: readonly [unknown, string][] = [
      [{ data: [{ id: 0, name: "bahman", kind: "human" }] }, "zero id"],
      [{ data: [{ id: 1, name: "bahman" }] }, "missing kind"],
      [{ data: [{ id: 1, name: "bahman", kind: "robot" }] }, "unknown kind"],
      [{ data: [{ id: 1, name: 7, kind: "human" }] }, "non-string name"],
      [{ data: [{ id: 1, name: "bahman", kind: "human" }, "bahman"] }, "non-object row"],
      [{ data: {} }, "data not an array"],
      [null, "null envelope"],
    ];
    for (const [response, label] of cases) {
      expect(participantsFromResponse(response), label).toBeNull();
    }
    // Rejection is all-or-nothing across the set, exactly as for a page: one bad
    // participant refuses the whole vocabulary, so the list never offers a filter
    // value the API would then reject.
    expect(participantsFromResponse({ data: [{ id: 1, name: "bahman", kind: "human" }, { id: 0, name: "x", kind: "human" }] }))
      .toBeNull();
    expect(participantsFromResponse("participants")).toBeNull();
  });

  test("labelsFromResponse normalizes the label vocabulary", () => {
    const rows = [{ id: 3, name: "phase-d" }, { id: 9, name: "web" }];
    expect(labelsFromResponse({ data: rows })).toEqual(rows);
    // An empty vocabulary is valid: the list then offers no label filter.
    expect(labelsFromResponse({ data: [] })).toEqual([]);
  });

  test("labelsFromResponse rejects a malformed label", () => {
    // A half-parsed vocabulary would offer a filter value the API rejects, so one
    // bad label invalidates the set rather than being skipped.
    expect(labelsFromResponse({ data: [{ id: 3, name: "phase-d" }, { id: 0, name: "web" }] })).toBeNull();
    expect(labelsFromResponse({ data: [{ id: 3, name: "phase-d" }, { name: "web" }] })).toBeNull();
    expect(labelsFromResponse({ data: [{ id: 3, name: "phase-d" }, ["web"]] })).toBeNull();
    expect(labelsFromResponse({ data: { id: 3, name: "phase-d" } })).toBeNull();
    expect(labelsFromResponse({})).toBeNull();
    expect(labelsFromResponse(undefined)).toBeNull();
  });
});

// --- view registration -------------------------------------------------------

describe("the list view registration", () => {
  test("registers `list` as a Preact component with the fixed route", () => {
    const entry = views["list"];
    expect(entry).toBeDefined();
    // `kind: "component"` is what routes the view through the Preact host rather
    // than the legacy `mount` path; `component` is the renderer itself.
    expect(entry?.kind).toBe("component");
    expect(typeof (entry as { component?: unknown } | undefined)?.component).toBe("function");
    expect(entry?.title).toBe("All work");
    expect(entry?.href).toBe("#/list");
    // So the shell's hash router resolves `#/list` to this entry.
    expect(Object.values(views).some((candidate) => candidate.href === "#/list")).toBe(true);
  });

  test("registers neither a legacy mount nor a hidden nav entry", () => {
    const entry = views["list"] as { mount?: unknown; hidden?: unknown } | undefined;
    expect(entry?.mount).toBeUndefined();
    expect(entry?.hidden).toBeUndefined();
  });
});

// --- shared status vocabulary ------------------------------------------------

describe("LIST_STATUSES", () => {
  test("is exactly the four statuses the API accepts, in order", () => {
    expect(LIST_STATUSES).toEqual(["todo", "doing", "blocked", "done"]);
    // A non-empty list guarantees the filter dropdown always offers a choice, and
    // the list is typed against `WorkStatus` so it cannot drift from the domain.
    expect(LIST_STATUSES.length).toBeGreaterThan(0);
  });
});

// --- what the parser hands the renderer ---------------------------------------

describe("the accepted page is safe to render", () => {
  test("a parsed item is plain data with no inherited members", () => {
    // The validator copies fields rather than passing the wire object along, so a
    // row can never smuggle a `__proto__`/`constructor` key into the table.
    const result = listPageFromResponse(page([{
      ...validItem(),
      __proto__: { injected: true },
      constructor: "nope",
    }]));
    expect(result).not.toBeNull();
    const item = result!.items[0] as ListItem;
    expect(Object.keys(item).sort()).toEqual(
      ["assignee", "backlogPosition", "id", "labels", "priority", "status", "title", "type"],
    );
    expect((item as unknown as Record<string, unknown>).injected).toBeUndefined();
  });
});
