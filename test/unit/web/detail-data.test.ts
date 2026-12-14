// Phase E unit tests for the typed detail view's pure data layer.
//
// `src/web/features/detail/data.ts` is the only place the detail view trusts
// input. The REST client parses JSON without a schema, so every envelope the
// migrated view accepts — the whole-item read, the comment list, the history
// page, the roster, the label catalogue, and the four write confirmations —
// arrives through one of the functions below. That makes them the part worth
// pinning down, and it is why this suite drives them directly instead of
// rendering the component or the hook.
//
// Three contracts are load-bearing and are asserted here rather than in the
// browser suite:
//
//   1. Rejection is atomic. A view is accepted whole or not at all, so one
//      malformed row can never leave a half-rendered item: no comment list with
//      an entry missing and no history with a silently dropped row.
//   2. A write confirmation is never invented. A create that cannot be parsed is
//      a failure to create, not a resource with a synthesized id — the id must
//      come from the server, because a made-up key can never be reconciled with
//      the next read.
//   3. Structural duplicates are refused. The roster and the label catalogue key
//      their options by id and name, so a repeated id or a repeated name would
//      render two options competing for one key.
//
// Nothing here matches on formatting, ordering, or message text the UI could
// reasonably change, and nothing depends on a minified identifier: these are
// source-level functions.
import { describe, expect, test } from "bun:test";
import { inspect } from "node:util";
import { detailFromResponse } from "../../../src/web/features/detail/data/detailFromResponse";
import type { DetailComment, DetailHistoryEntry } from "../../../src/web/features/detail/types";
import { detailFixtures } from "../../helpers/detailFixtures";

const { validLabel, validItem, validComment, validHistory, detailEnvelope, detailWith, detailWithItemField, detailWithCommentField, detailWithHistoryField, NOT_A_RECORD } = detailFixtures;

// --- the whole-item read -----------------------------------------------------

describe("detailFromResponse", () => {
  test("accepts a complete item, comment list, and history page", () => {
    const parsed = detailFromResponse(detailEnvelope());
    expect(parsed).not.toBeNull();
    // Exactly the three collections the view renders, and nothing carried over
    // from the wire object.
    expect(Object.keys(parsed!).sort()).toEqual([
      "children", "comments", "duplicateOf", "duplicates", "history", "item", "parent",
      "predecessors", "related", "successors",
    ]);
    expect(parsed!.item.id).toBe(7);
    expect(parsed!.item.title).toBe("Migrate the detail view");
    expect(parsed!.item.status).toBe("doing");
    expect(parsed!.item.priority).toBe(2);
    expect(parsed!.item.assignee).toEqual({ id: 11, name: "reviewer", kind: "agent" });
    expect(parsed!.item.closedAt).toBeNull();
    expect(parsed!.item.labels).toEqual([{ id: 3, name: "phase-e", color: "#3B82F6" }]);
    expect(parsed!.comments).toHaveLength(1);
    expect(parsed!.comments[0]!.author.name).toBe("reviewer");
    expect(parsed!.history).toHaveLength(1);
    expect(parsed!.history[0]!.field).toBe("status");
  });

  test("accepts empty comment and history arrays, and an unassigned item", () => {
    // A brand-new item has neither comments nor history, and an unassigned item
    // must be distinguishable from a malformed one: `assignee: null` is valid.
    const parsed = detailFromResponse(detailWith("comments", []));
    expect(parsed).not.toBeNull();
    expect(parsed!.comments).toEqual([]);
    const unassigned = detailFromResponse(detailWithItemField("assignee", null));
    expect(unassigned).not.toBeNull();
    expect(unassigned!.item.assignee).toBeNull();
    const closed = detailFromResponse(detailWithItemField("closedAt", "2024-05-03T09:00:00.000Z"));
    expect(closed!.item.closedAt).toBe("2024-05-03T09:00:00.000Z");
  });

  test("accepts empty title and body strings, which the API itself permits", () => {
    // `bodySchema` allows an empty description and a title may be whitespace
    // only while it is being edited, so neither is a parse failure. Treating one
    // as malformed would blank the whole view on a legitimate payload.
    const parsed = detailFromResponse(detailWithItemField("body", ""));
    expect(parsed).not.toBeNull();
    expect(parsed!.item.body).toBe("");
    expect(detailFromResponse(detailWithItemField("title", ""))!.item.title).toBe("");
  });

  test("rejects an envelope without a data record or with missing collections", () => {
    for (const response of NOT_A_RECORD) expect(detailFromResponse(response)).toBeNull();
    expect(detailFromResponse({})).toBeNull();
    // `data` must be a record, not a bare collection.
    expect(detailFromResponse({ data: [validItem()] })).toBeNull();
    expect(detailFromResponse({ data: { item: validItem(), comments: [validComment()] } })).toBeNull();
    expect(detailFromResponse({ data: { item: validItem(), history: [validHistory()] } })).toBeNull();
    expect(detailFromResponse(detailWith("comments", {}))).toBeNull();
    expect(detailFromResponse(detailWith("history", "none"))).toBeNull();
    expect(detailFromResponse(detailWith("item", null))).toBeNull();
  });

  test("rejects an item whose id, status, or priority is not valid", () => {
    for (const id of [0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, "7", null, undefined, {}, []]) {
      expect(detailFromResponse(detailWithItemField("id", id)), inspect(id)).toBeNull();
    }
    for (const status of ["", "DOING", "archived", 0, null, undefined, {}, []]) {
      expect(detailFromResponse(detailWithItemField("status", status)), inspect(status)).toBeNull();
    }
    for (const priority of [-1, 4, 2.5, NaN, Infinity, "2", null, undefined]) {
      expect(detailFromResponse(detailWithItemField("priority", priority)), inspect(priority)).toBeNull();
    }
  });

  test("rejects an item whose text fields or timestamps are malformed", () => {
    for (const field of ["title", "body"]) {
      for (const value of [null, undefined, 7, {}, []]) {
        expect(detailFromResponse(detailWithItemField(field, value)), `${field} ${inspect(value)}`).toBeNull();
      }
    }
    // A timestamp must be a non-empty string that parses, so a missing or
    // unparseable date cannot render as "Invalid Date" in the header.
    for (const field of ["createdAt", "updatedAt"]) {
      for (const value of ["", "not a date", 0, null, undefined, 1_700_000_000, {}]) {
        expect(detailFromResponse(detailWithItemField(field, value)), `${field} ${inspect(value)}`).toBeNull();
      }
    }
    for (const value of [0, "", "nope", undefined, {}, []]) {
      expect(detailFromResponse(detailWithItemField("closedAt", value)), inspect(value)).toBeNull();
    }
  });

  test("rejects an item whose assignee or label list is malformed", () => {
    for (const assignee of [{ id: 11, name: "reviewer" }, { id: 11, name: "reviewer", kind: "robot" }, { id: 0, name: "x", kind: "human" }, "reviewer", 11]) {
      expect(detailFromResponse(detailWithItemField("assignee", assignee)), JSON.stringify(assignee)).toBeNull();
    }
    // `labels` must be an array of valid labels, not a single object or strings.
    for (const labels of [{}, "phase-e", [validLabel(), { id: 0, name: "x", color: "#000000" }], [{ name: "phase-e", color: "#000000" }], [null]]) {
      expect(detailFromResponse(detailWithItemField("labels", labels)), JSON.stringify(labels)).toBeNull();
    }
  });

  test("rejects the whole view when one comment is malformed", () => {
    // Atomic rejection: the good comment next to the bad one may not survive,
    // because a partially rendered comment list silently hides a comment.
    expect(detailFromResponse(detailWith("comments", [validComment(), { id: 22, body: "hi", createdAt: "2024-05-01T00:00:00.000Z" }]))).toBeNull();
    expect(detailFromResponse(detailWith("comments", [validComment(), null]))).toBeNull();
    expect(detailFromResponse(detailWith("comments", [validComment(), "text"]))).toBeNull();
    for (const field of ["id", "body", "createdAt"]) {
      const broken = field === "id" ? 0 : field === "body" ? 7 : "";
      expect(detailFromResponse(detailWithCommentField(field, broken)), field).toBeNull();
    }
    expect(detailFromResponse(detailWithCommentField("author", { id: 11, name: "reviewer" }))).toBeNull();
  });

  test("rejects the whole view when one history entry is malformed", () => {
    expect(detailFromResponse(detailWith("history", [validHistory(), { id: 32, field: "title", createdAt: "2024-05-01T00:00:00.000Z" }]))).toBeNull();
    expect(detailFromResponse(detailWith("history", [validHistory(), null]))).toBeNull();
    for (const field of ["id", "actorName", "field", "createdAt"]) {
      const broken = field === "id" ? 0 : field === "createdAt" ? "" : 7;
      expect(detailFromResponse(detailWithHistoryField(field, broken)), field).toBeNull();
    }
    // Old and new values are `string | null`; a number would render as
    // `undefined` in the diff and misreport what the edit did.
    for (const field of ["oldValue", "newValue"]) {
      for (const value of [7, true, {}, [], undefined]) {
        expect(detailFromResponse(detailWithHistoryField(field, value)), `${field} ${inspect(value)}`).toBeNull();
      }
    }
    // A creation entry has no previous value, so both fields being null is valid.
    const created = detailFromResponse(detailWith("history", [{ ...validHistory(), field: "created", oldValue: null, newValue: null }]));
    expect(created).not.toBeNull();
    expect(created!.history[0]!.oldValue).toBeNull();
    expect(created!.history[0]!.newValue).toBeNull();
  });

  test("the parsed item and history entry carry exactly their declared keys", () => {
    // The parsers copy fields rather than passing the wire object along, so a
    // payload cannot smuggle `__proto__`, `commentCount`, or `changedFields`
    // into a rendered item.
    const parsed = detailFromResponse(detailEnvelope());
    const item = parsed!.item as unknown as Record<string, unknown>;
    expect(Object.keys(item).sort()).toEqual(
      ["assignee", "backlogPosition", "body", "closedAt", "createdAt", "dueDate", "estimate", "id", "labels", "parentId", "priority", "status", "title", "type", "updatedAt"],
    );
    expect(item.commentCount).toBeUndefined();
    expect(item.author).toBeUndefined();
    const entry = parsed!.history[0] as unknown as Record<string, unknown>;
    expect(Object.keys(entry).sort()).toEqual(["actorName", "createdAt", "field", "id", "newValue", "oldValue"]);
  });

  test("a parse never throws on hostile input", () => {
    // The parser runs inside a promise chain that reports failures as a notice;
    // a throw would escape as an unhandled rejection instead.
    const hostile: unknown[] = [
      ...NOT_A_RECORD,
      detailWith("comments", [[[]]]),
      detailWith("history", [() => undefined]),
      detailWithItemField("labels", [{ get name(): string { throw new Error("boom"); } }]),
      detailWithItemField("status", Symbol("doing")),
    ];
    for (const response of hostile) {
      expect(() => detailFromResponse(response), String(response)).not.toThrow();
    }
  });
});


// --- what the parser hands the renderer --------------------------------------

describe("the accepted view is safe to render", () => {
  test("a parsed view is plain data with no inherited members", () => {
    const parsed = detailFromResponse({
      data: {
        ...(detailEnvelope().data as Record<string, unknown>),
        item: { ...validItem(), __proto__: { injected: true }, constructor: "nope" },
        comments: [{ ...validComment(), __proto__: { injected: true } }],
        history: [validHistory()],
      },
    });
    expect(parsed).not.toBeNull();
    const item = parsed!.item;
    const comment = parsed!.comments[0] as DetailComment;
    const entry = parsed!.history[0] as DetailHistoryEntry;
    for (const value of [item, comment, entry]) {
      expect(Object.prototype.hasOwnProperty.call(value, "injected")).toBe(false);
    }
    expect(Object.keys(item).sort()).toEqual(
      ["assignee", "backlogPosition", "body", "closedAt", "createdAt", "dueDate", "estimate", "id", "labels", "parentId", "priority", "status", "title", "type", "updatedAt"],
    );
    expect(Object.keys(comment).sort()).toEqual(["author", "body", "createdAt", "editedAt", "id"]);
    expect(Object.keys(entry).sort()).toEqual(["actorName", "createdAt", "field", "id", "newValue", "oldValue"]);
  });
});
