// Detail data layer: write confirmations, planning fields and comment edits.
// Fixtures come from test/helpers/detailFixtures.ts; see detail-data.test.ts for the contracts these suites pin.
import { describe, expect, test } from "bun:test";
import { commentFromResponse } from "../../../src/web/features/detail/data/commentFromResponse";
import { itemFromDetailResponse } from "../../../src/web/features/detail/data/itemFromDetailResponse";
import { labelFromResponse } from "../../../src/web/features/detail/data/labelFromResponse";
import { mentionedNamesFromResponse } from "../../../src/web/features/detail/data/mentionedNamesFromResponse";
import { detailFixtures } from "../../helpers/detailFixtures";

const { validParticipant, validLabel, validItem, itemWith, validComment, detailEnvelope, patchEnvelope, NOT_A_RECORD } = detailFixtures;

// --- write confirmations -----------------------------------------------------

describe("itemFromDetailResponse", () => {
  test("accepts the item a PATCH returns, ignoring the fields the view does not read", () => {
    const item = itemFromDetailResponse(patchEnvelope());
    expect(item).not.toBeNull();
    expect(item!.id).toBe(7);
    expect(item!.title).toBe("Migrate the detail view");
    expect((item as unknown as Record<string, unknown>).changedFields).toBeUndefined();
  });

  test("rejects an envelope with no readable item", () => {
    for (const response of NOT_A_RECORD) expect(itemFromDetailResponse(response)).toBeNull();
    expect(itemFromDetailResponse({})).toBeNull();
    expect(itemFromDetailResponse({ data: null })).toBeNull();
    // The whole-item read envelope is not an item: a PATCH response is `data`
    // itself, and reading the read-envelope's `item` here would accept a shape
    // the route never returns.
    expect(itemFromDetailResponse(detailEnvelope())).toBeNull();
    expect(itemFromDetailResponse({ data: { item: validItem() } })).toBeNull();
    expect(itemFromDetailResponse({ data: itemWith("updatedAt", "not a date") })).toBeNull();
  });

  test("rejects a partially valid item rather than merging it", () => {
    // A PATCH confirmation replaces the rendered item, so a degraded copy would
    // erase fields the view still shows. Nothing partial is accepted.
    for (const field of ["id", "status", "priority", "assignee", "labels", "createdAt", "updatedAt", "closedAt"]) {
      const value = field === "id" ? 0 : field === "closedAt" ? "never" : field === "labels" ? [{}] : field === "assignee" ? undefined : "bad";
      expect(itemFromDetailResponse({ data: itemWith(field, value) }), field).toBeNull();
    }
  });
});

describe("labelFromResponse", () => {
  test("accepts the single label a create returns and keeps the server's id", () => {
    const label = labelFromResponse({ data: validLabel() });
    expect(label).toEqual({ id: 3, name: "phase-e", color: "#3B82F6" });
    // The id is exactly the one the server sent, so the new label can be
    // reconciled with the next catalogue read.
    expect(labelFromResponse({ data: { id: 99, name: "new", color: "#10B981" } })!.id).toBe(99);
  });

  test("a create whose response cannot be parsed is a failure, never an invented label", () => {
    // The synthesizing version of this function (a counter, or a placeholder id
    // such as `MAX_SAFE_INTEGER - length`) would return a label here. Any id it
    // invented could never be reconciled with an authoritative read, so it would
    // survive as a phantom option for the rest of the session.
    for (const response of NOT_A_RECORD) expect(labelFromResponse(response)).toBeNull();
    expect(labelFromResponse({})).toBeNull();
    expect(labelFromResponse({ data: null })).toBeNull();
    expect(labelFromResponse({ data: { name: "phase-e", color: "#3B82F6" } })).toBeNull();
    expect(labelFromResponse({ data: { id: 3, name: "phase-e" } })).toBeNull();
    expect(labelFromResponse({ data: { id: 0, name: "phase-e", color: "#3B82F6" } })).toBeNull();
    expect(labelFromResponse({ data: { id: 3, name: "phase-e", color: 3 } })).toBeNull();
    // A catalogue envelope is not a create confirmation.
    expect(labelFromResponse({ data: [validLabel()] })).toBeNull();
  });

  test("the returned label carries only id, name, and color", () => {
    const label = labelFromResponse({ data: { ...validLabel(), createdAt: "2024-05-01T00:00:00.000Z", __proto__: { injected: true } } });
    expect(Object.keys(label!).sort()).toEqual(["color", "id", "name"]);
    expect((label as unknown as Record<string, unknown>).injected).toBeUndefined();
  });
});

describe("commentFromResponse", () => {
  test("accepts the comment a POST returns", () => {
    const comment = commentFromResponse({ data: { comment: validComment(), mentionedParticipants: [validParticipant()] } });
    expect(comment).not.toBeNull();
    expect(comment!.id).toBe(21);
    expect(comment!.body).toBe("Looks good to me.");
    expect(comment!.author).toEqual({ id: 11, name: "reviewer", kind: "agent" });
  });

  test("rejects a comment response that is missing, empty, or malformed", () => {
    for (const response of NOT_A_RECORD) expect(commentFromResponse(response)).toBeNull();
    expect(commentFromResponse({})).toBeNull();
    expect(commentFromResponse({ data: {} })).toBeNull();
    expect(commentFromResponse({ data: { comment: null } })).toBeNull();
    // A bare comment is not the envelope: the route wraps it in `data.comment`,
    // and accepting the bare form would hide a server contract change.
    expect(commentFromResponse({ data: validComment() })).toBeNull();
    expect(commentFromResponse({ data: { comment: { id: 22, body: "hi" } } })).toBeNull();
    expect(commentFromResponse({ data: { comment: { ...validComment(), id: 0 } } })).toBeNull();
    expect(commentFromResponse({ data: { comment: { ...validComment(), createdAt: "" } } })).toBeNull();
  });
});

describe("mentionedNamesFromResponse", () => {
  test("accepts the participants the server actually notified, in order", () => {
    // The notice lists these names, so order and content must be the server's
    // rather than a re-derivation from the comment body.
    const names = mentionedNamesFromResponse({
      data: { comment: validComment(), mentionedParticipants: [validParticipant(), { id: 12, name: "admin", kind: "human" }] },
    });
    expect(names).toEqual(["reviewer", "admin"]);
  });

  test("an accepted comment with no mention yields an empty list, not a failure", () => {
    // The composer still clears the draft and reports "Comment added."; a
    // failure here would be indistinguishable from a rejected write.
    expect(mentionedNamesFromResponse({ data: { comment: validComment(), mentionedParticipants: [] } })).toEqual([]);
  });

  test("rejects an unreadable mention list so the notice falls back rather than guessing", () => {
    for (const response of NOT_A_RECORD) expect(mentionedNamesFromResponse(response)).toBeNull();
    expect(mentionedNamesFromResponse({})).toBeNull();
    expect(mentionedNamesFromResponse({ data: {} })).toBeNull();
    expect(mentionedNamesFromResponse({ data: { mentionedParticipants: null } })).toBeNull();
    expect(mentionedNamesFromResponse({ data: { mentionedParticipants: "reviewer" } })).toBeNull();
    expect(mentionedNamesFromResponse({ data: { mentionedParticipants: [{ id: 11, name: "reviewer" }] } })).toBeNull();
    expect(mentionedNamesFromResponse({ data: { mentionedParticipants: [null] } })).toBeNull();
    // An unreadable list with a good comment must still be reported as unreadable:
    // half-parsed mentions would announce the wrong people.
    expect(mentionedNamesFromResponse({ data: { comment: validComment(), mentionedParticipants: [validParticipant(), 0] } })).toBeNull();
  });
});


describe("planning fields and comment edits", () => {
  test("dueDate and estimate are parsed, and absent values read as null", () => {
    const planned = itemFromDetailResponse({ data: { ...validItem(), dueDate: "2026-12-24", estimate: 5 } });
    expect(planned?.dueDate).toBe("2026-12-24");
    expect(planned?.estimate).toBe(5);
    const legacy = itemFromDetailResponse({ data: validItem() });
    expect(legacy?.dueDate).toBeNull();
    expect(legacy?.estimate).toBeNull();
    const cleared = itemFromDetailResponse({ data: { ...validItem(), dueDate: null, estimate: null } });
    expect(cleared?.dueDate).toBeNull();
    expect(cleared?.estimate).toBeNull();
  });

  test("a malformed due date or estimate rejects the item", () => {
    for (const dueDate of ["24/12/2026", "2026-12-24T00:00:00Z", 20261224, ""]) {
      expect(itemFromDetailResponse({ data: { ...validItem(), dueDate } })).toBeNull();
    }
    for (const estimate of [-1, 1.5, "3", Number.NaN]) {
      expect(itemFromDetailResponse({ data: { ...validItem(), estimate } })).toBeNull();
    }
  });

  test("editedAt is carried on comments, null when never edited", () => {
    const edited = commentFromResponse({ data: { comment: { ...validComment(), editedAt: "2024-05-03T09:00:00.000Z" } } });
    expect(edited?.editedAt).toBe("2024-05-03T09:00:00.000Z");
    expect(commentFromResponse({ data: { comment: validComment() } })?.editedAt).toBeNull();
    expect(commentFromResponse({ data: { comment: { ...validComment(), editedAt: "not a time" } } })).toBeNull();
  });
});
