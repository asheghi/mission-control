// Compiled binary bundle: typed board and list
// Exercises the compiled single binary; skips automatically when dist/workboard
// has not been built (bun run build). The bundle is the only place the *shipped*
// artifact is checked, so these assertions run on the bytes the executable serves.
import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { fetchBundleSource } from "../helpers/e2e/fetchBundleSource";
import { legacyMountKeys } from "../helpers/e2e/legacyMountKeys";
import { skipWithoutBinary } from "../helpers/e2e/skipWithoutBinary";
import { startBinaryBoard } from "../helpers/e2e/startBinaryBoard";
import type { BinaryBoard } from "../helpers/e2e/startBinaryBoard";

// --- Phase C: the typed board -------------------------------------------------
//
// The compiled binary embeds the browser bundle, so this is the only place the
// *shipped* artifact is checked for the board migration. The markers are the
// same class of literal the static suite uses — surviving minification because
// they are DOM strings or Preact slot-prop names, never minified identifiers.
// A Preact bundle contains no HTML source text, so element types are asserted
// as their string literals (`"select"`), not as tags (`<select`).

// The typed board's structure, card chrome, and per-column quick add.
const TYPED_BOARD_MARKERS = [
  "board-column",
  "board-column-title",
  "board-cards",
  "board-card-title",
  "bd-card-top",
  "bd-card-labels",
  "bd-card-foot",
  "bd-add-row",
  "bd-quick-add",
] as const;

// Source-level signatures of the legacy `src/web/board.js` module. A minifier
// leaves these names and calls alone, so their presence would mean the legacy
// board is still bundled alongside the typed component.
const LEGACY_BOARD_SIGNATURES = [
  'addEventListener("dragover"',
  'addEventListener("drop"',
  "classList.add(\"drop-target\")",
  'role: "link"',
  "cardNode",
  "quickAddForm",
  "renderCards",
  "changeStatus",
] as const;

// --- Phase D: the typed list --------------------------------------------------
//
// The compiled binary embeds the browser bundle, so this is the only place the
// *shipped* artifact is checked for the list migration. The markers are the same
// class of literal the static suite uses — surviving minification because they
// are DOM strings or Preact slot-prop names, never minified identifiers.

// The typed list's structure: table, filter toolbar, bulk-selection bar, footer.
const TYPED_LIST_MARKERS = [
  "list-view",
  "list-toolbar",
  "list-table-scroller",
  "list-table",
  "wl-labels",
  "list-item-title",
  "list-empty-row",
  "list-footer",
  // The bulk-selection bar and the row checkbox of the redesigned table.
  "wl-bulkbar",
  "ui-checkbox",
] as const;

// The visible strings a user reads, so they are contract rather than detail.
const TYPED_LIST_LABEL_MARKERS = [
  "Filter work items",
  "Search titles",
  "Search title, text, or #id…",
  "Filter by ",
  ". Change filter",
  "Due in the next 7 days",
  "Custom range",
  "Saved views",
  "Show columns",
  "Sort by ",
  "Reset filters",
  "Load more",
  "Bulk actions",
  " for selected items",
  "Clear selection (Esc)",
  "Select all loaded work items",
  "Select #",
  "Work items table",
  "No work items match these filters",
  "No work items yet",
  "1 item loaded",
  " items loaded",
] as const;

// Source-level signatures of the legacy `src/web/list.js` module. Their presence
// would mean the legacy list still ships alongside the typed component, with a
// second `list` view registration and synthetic `role="link"` rows.
const LEGACY_LIST_SIGNATURES = [
  "updateSelectionBar",
  "reapplyAssigneeFilter",
  "reapplyLabelFilter",
  "reapplySelectFilter",
  "syncClearButton",
  "renderRows",
  "resetFilters",
  "fetchPage",
  // Its per-row rendering built a synthetic `role="link"` row that navigated on
  // click/keydown instead of a real anchor.
  'role: "link"',
  "Open work item #",
  // Its visible strings, distinct from the typed list's. (The legacy module
  // also said "Assign to…" and "Select #", but the redesigned list legitimately
  // uses both — the bulk AssigneePicker placeholder and the row checkbox label —
  // so they are no longer a signal of the legacy module and are not listed.)
  "Assign selected to",
  "updates failed",
  "item(s)",
  "Could not load items: ",
  "Could not load filters: ",
  "Search, filter, and manage every item in one place.",
] as const;

let board: BinaryBoard | null = null;

setDefaultTimeout(30_000);

beforeAll(async () => {
  if (!skipWithoutBinary()) board = await startBinaryBoard();
});

afterAll(async () => {
  await board?.stop();
});

describe("Compiled binary bundle", () => {
  test("the typed board and list are what shipped, and the legacy ones are gone", async () => {
    if (board === null) return;
    const bundleSource = await fetchBundleSource(board.baseUrl);

    // --- Phase C: the typed board is what shipped ------------------------
    //
    // The board is now a Preact component. These markers prove the compiled
    // binary serves the migrated board rather than a stale or empty bundle.
    for (const marker of TYPED_BOARD_MARKERS) {
      expect(bundleSource, `typed board marker missing: ${marker}`).toContain(marker);
    }
    // The four columns still render by their visible labels, and the empty
    // and failure states survive the migration.
    for (const label of ["To do", "Doing", "Blocked", "Done"]) {
      expect(bundleSource, `column label missing: ${label}`).toContain(label);
    }
    expect(bundleSource).toContain("No items");
    expect(bundleSource).toContain("Loading board");
    // The card title is a semantic native anchor, not a synthetic role link.
    expect(bundleSource).toContain("board-card-title");
    expect(bundleSource).toContain("#/item/");
    expect(bundleSource).toContain('"a"');
    // The status control is a native select with an accessible name, and the
    // title handles Left/Right so status changes work without dragging.
    expect(bundleSource).toContain("Move #");
    expect(bundleSource).toContain("to status");
    expect(bundleSource).toContain('"select"');
    expect(bundleSource).toContain("ArrowLeft");
    expect(bundleSource).toContain("ArrowRight");
    // Quick add is labelled per column and bounded.
    expect(bundleSource).toContain("Add item to");
    expect(bundleSource).toContain("maxLength");
    // Drag & drop survives as Preact slot props, reading the payload it wrote.
    expect(bundleSource).toContain("draggable");
    expect(bundleSource).toContain("onDragStart");
    expect(bundleSource).toContain("onDrop");
    expect(bundleSource).toContain("getData");
    expect(bundleSource).toContain("setData");
    expect(bundleSource).toContain("text/plain");

    // The legacy board module is not bundled: its imperative drag wiring and
    // its unminified helper names are all gone.
    for (const signature of LEGACY_BOARD_SIGNATURES) {
      expect(bundleSource, `legacy board signature present: ${signature}`).not.toContain(signature);
    }
    expect(bundleSource).not.toContain('addEventListener("dragover"');
    expect(bundleSource).not.toContain('role: "link"');
    expect(bundleSource).not.toContain('role="link"');

    // Exactly one event-feed owner: the SSE path appears once, and the
    // board refreshes from it rather than opening a second stream.
    expect(bundleSource.split("api/events").length - 1).toBe(1);

    // --- Phase D: the typed list is what shipped -------------------------
    //
    // The list is now a Preact component. These markers prove the compiled
    // binary serves the migrated list rather than a stale or empty bundle.
    for (const marker of TYPED_LIST_MARKERS) {
      expect(bundleSource, `typed list marker missing: ${marker}`).toContain(marker);
    }
    for (const marker of TYPED_LIST_LABEL_MARKERS) {
      expect(bundleSource, `typed list label missing: ${marker}`).toContain(marker);
    }
    // The empty, loading, and failure states survive the migration, so a user
    // never sees a blank table with no explanation.
    expect(bundleSource).toContain("Loading work items…");
    expect(bundleSource).toContain("Retry");
    for (const message of [
      "Could not load work items. Please try again.",
      "Some filter options could not be loaded.",
      "Workboard returned list data in an unexpected format.",
      "Could not load more work items because pagination did not advance.",
    ]) {
      expect(bundleSource, `list error message missing: ${message}`).toContain(message);
    }
    // The list is built from native controls and links each row with a real
    // anchor to the same `#/item/` route the board's card uses.
    expect(bundleSource).toContain('"select"');
    expect(bundleSource).toContain('"table"');
    expect(bundleSource).toContain("#/item/");
    expect(bundleSource).toContain("assigneeId");
    expect(bundleSource).toContain("Unassign");

    // Board, list, and detail are registered side by side with the same
    // component shape, and each route is registered exactly once.
    expect(bundleSource).toContain('{kind:"component",title:"All work",href:"#/list",component:');
    expect(bundleSource).toContain('{kind:"component",title:"Board",href:"#/board",component:');
    expect(bundleSource).toContain('{kind:"component",title:"Item",href:"#/item",hidden:!0,component:');
    expect(bundleSource.split('title:"All work",href:"#/list"').length - 1).toBe(1);
    // Phase E migrated the last legacy view, so no registration carries a
    // `mount` any more. That absence is what proves the checks below are
    // testing for the legacy modules' signatures rather than for `mount`.
    expect(legacyMountKeys(bundleSource)).toEqual([]);

    // The legacy list module is not bundled: its imperative row and filter
    // helpers, its synthetic role-link rows, and its own visible strings are
    // all gone.
    for (const signature of LEGACY_LIST_SIGNATURES) {
      expect(bundleSource, `legacy list signature present: ${signature}`).not.toContain(signature);
    }

  }, 30_000);
});
