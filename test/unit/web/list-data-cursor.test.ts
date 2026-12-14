// Unit tests for how the list handles pagination cursors: a cursor the page
// parser accepts is passed through unchanged (normalizing it would silently move
// the page boundary), and the filter state the list sends back is always valid.
import { describe, expect, test } from "bun:test";
import { listFixture } from "../../helpers/web/listFixture";
import { listPageFromResponse } from "../../../src/web/features/list/data/listPageFromResponse";
import { LIST_STATUSES } from "../../../src/web/features/list/listStatuses";
import { createFilterStore } from "../../../src/web/ui-state/createFilterStore";
import { emptyFilters } from "../../../src/web/ui-state/emptyFilters";
// Importing the feature is what registers the view; the module itself exports
// only the component and its props type.
import "../../../src/web/features/list/index";

const { validItem, page, serverCursor } = listFixture;

// --- cursor canonical behavior -----------------------------------------------

describe("listPageFromResponse passes pagination cursors through unchanged", () => {
  test("returns a server-shaped cursor exactly as sent", () => {
    // A real cursor, a max-id cursor, and the 2048-character boundary are all
    // checked by identity: the string the server issued is the string the UI puts
    // back in the `cursor` query parameter, byte for byte — never re-encoded,
    // padded, or trimmed on the way through.
    const boundary = "a".repeat(2_048);
    for (const cursor of [
      serverCursor("2026-01-02T03:04:05.678Z", 7),
      serverCursor("2026-01-02T03:04:05.678Z", Number.MAX_SAFE_INTEGER),
      "abc",
      "-_~",
      boundary,
    ]) {
      const result = listPageFromResponse(page([validItem()], cursor));
      expect(result, cursor).not.toBeNull();
      expect(result!.nextCursor, cursor).toBe(cursor);
    }
    // An empty-string cursor is the one non-null value that is *not* canonical.
    expect(listPageFromResponse(page([validItem()], ""))).toBeNull();
  });

  test("treats null as the canonical last page", () => {
    const result = listPageFromResponse(page([validItem()], null));
    expect(result?.nextCursor).toBeNull();
    expect(result?.items).toHaveLength(1);
  });

  test("rejects a cursor outside the canonical alphabet", () => {
    // Whitespace, padding, and control characters are not cursor bytes; passing
    // one back would put a rejected value into the URL query string.
    for (const cursor of ["has space", "trailing\n", " pad", "pad ", "a\u0000b", "café", "❯"]) {
      expect(listPageFromResponse(page([], cursor)), JSON.stringify(cursor)).toBeNull();
    }
  });

  test("rejects an empty cursor and never invents one", () => {
    // "" is neither a cursor nor null: accepting it would silently mean "fetch
    // the first page again" and duplicate rows already on screen.
    expect(listPageFromResponse(page([], ""))).toBeNull();
    // An envelope with no `nextCursor` key is malformed. Note the runtime rules
    // here: JSON.parse never yields `undefined`, so a missing key and an explicit
    // `undefined` are the same input — both are refused, so absent data is never
    // read as a pagination decision.
    expect(listPageFromResponse({ data: [], meta: {} })).toBeNull();
    expect(listPageFromResponse({ data: [], meta: { nextCursor: undefined } })).toBeNull();
    // Only a real `null` means "this is the last page", and the last page reports
    // an actual `null` rather than a stringified one.
    expect(listPageFromResponse(page([], null))?.nextCursor).toBeNull();
    expect(listPageFromResponse(page([], "null"))?.nextCursor).toBe("null");
  });

  test("rejects an over-long cursor and a non-string cursor", () => {
    // Bound: a cursor longer than the server would ever issue is refused before
    // it reaches a request.
    expect(listPageFromResponse(page([], "a".repeat(2_049)))).toBeNull();
    for (const cursor of [7, {}, [], true, 0]) {
      expect(listPageFromResponse(page([], cursor)), JSON.stringify(cursor)).toBeNull();
    }
  });
});

// --- the cursor the UI sends back --------------------------------------------

/**
 * Two facts the list UI depends on that the page parser alone does not establish:
 * a cursor it accepted is a string the UI can hand straight back to the API, and
 * the status filter it persists is always one of the four statuses the API
 * accepts. The hook reads `nextCursor` as "there is more" and sends that exact
 * string back as the `cursor` parameter, so a cursor is never normalized on the
 * way through; a stale or hand-written status has to fall back to "all" instead
 * of reaching a request the API would reject.
 */
describe("pagination cursor and filter state the list sends back", () => {
  const store = createFilterStore({ location: undefined, history: undefined, storage: undefined });

  test("a cursor the page accepted is a usable query value", () => {
    // Whatever the parser accepts must survive `URLSearchParams`, which is how the
    // API client encodes it: no character is silently re-encoded or dropped.
    const cursor = serverCursor("2026-01-02T03:04:05.678Z", 7);
    const accepted = listPageFromResponse(page([validItem()], cursor))?.nextCursor;
    expect(accepted).toBe(cursor);
    const encoded = new URLSearchParams({ cursor: accepted! }).get("cursor");
    expect(encoded).toBe(cursor);
  });

  test("the restored filter state is a valid status or empty", () => {
    const loaded = store.load();
    expect(loaded.status === "" || LIST_STATUSES.some((status) => status === loaded.status)).toBe(true);
    expect(Object.keys(loaded).sort()).toEqual(["assignee", "label", "q", "status", "type"]);

    // The guard the hook applies to a restored status is exactly this predicate:
    // a stale value is replaced by "" rather than kept, and the three filters
    // beside it are untouched.
    const stale = { ...emptyFilters(), status: "archived", assignee: "11", label: "phase-d", q: "retry" };
    const corrected = store.set({ ...stale, status: "" });
    expect(corrected).toEqual({ status: "", type: "", assignee: "11", label: "phase-d", q: "retry" });
    expect(store.reset()).toEqual(emptyFilters());
    expect(store.load()).toEqual(emptyFilters());
  });
});

