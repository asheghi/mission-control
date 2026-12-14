// Compiled binary bundle: typed detail and deleted legacy frontend
// Exercises the compiled single binary; skips automatically when dist/workboard
// has not been built (bun run build). The bundle is the only place the *shipped*
// artifact is checked, so these assertions run on the bytes the executable serves.
import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { fetchBundleSource } from "../helpers/e2e/fetchBundleSource";
import { legacyMountKeys } from "../helpers/e2e/legacyMountKeys";
import { skipWithoutBinary } from "../helpers/e2e/skipWithoutBinary";
import { startBinaryBoard } from "../helpers/e2e/startBinaryBoard";
import type { BinaryBoard } from "../helpers/e2e/startBinaryBoard";

// --- Phase E: the typed detail ------------------------------------------------
//
// The compiled binary embeds the browser bundle, so this is the only place the
// *shipped* artifact is checked for the detail migration. The markers are the
// same class of literal the static suite uses — surviving minification because
// they are DOM strings, ARIA attributes, visible text, or Preact slot-prop
// names, never minified identifiers.

// The typed detail view's structure: header and title input, field controls,
// label editor, description tabs and panels, composer with its mention listbox,
// comment list, and history card with its diff rows.
const TYPED_DETAIL_MARKERS = [
  "dv-title-field",
  "detail-title",
  "dv-props-body",
  "property-trigger",
  "dv-labels",
  "dv-label-add",
  "detail-body",
  "dv-segmented",
  "detail-comments",
  "detail-history",
  "comment-head",
  "mention-list",
  "mention-option",
  "diff-stat",
  "dv-crumbs",
] as const;

// The accessible names the typed detail view carries. These are the
// user-visible strings, so they are contract rather than implementation.
const TYPED_DETAIL_LABEL_MARKERS = [
  "Work item #",
  "Breadcrumb",
  "Back to backlog",
  "Item actions",
  "Copy link to this item",
  "Description view",
  "Edit description",
  "Preview",
  "Edit",
  "Mention suggestions",
  "Add a comment",
  "No activity yet. Start the conversation above.",
  "No history yet.",
  "Edit labels",
  "Add label",
  "Delete item",
  "updated the description",
  "Description change by ",
] as const;

// Source-level signatures of the legacy `src/web/detail.js` module. A minifier
// leaves these names and calls alone, so their presence would mean the legacy
// detail module still ships alongside the typed component, with a second
// `detail` registration and a second set of imperative handlers.
const LEGACY_DETAIL_SIGNATURES = [
  "safeUrl",
  "renderInline",
  "renderMarkdown",
  "formatTime",
  "lcsOps",
  "diffCounts",
  "applyAssigneeSelection",
  "renderAssigneeOptions",
  "renderLabels",
  "scheduleTitleSave",
  "renderComments",
  "renderHistory",
  "renderHistoryEntry",
  // Its serial-queue helper and inline markdown scanner, which only it imported.
  "resolveAssignableParticipant",
  "tabIndexForKey",
] as const;

// Source-level markers of the deleted modules and of the shell's compatibility
// surfaces. A minifier leaves these names and calls alone, so any one of them
// surviving in the shipped bytes means the legacy path is still compiled in.
const DELETED_LEGACY_BUNDLE_MARKERS = [
  // `legacy-bridge.js`
  "setNavigateRenderer",
  "navigateRenderer",
  // The inert `app.js` re-export surface
  "errorBanner",
  // The shell's DOM error bridge and legacy host
  "showMountError",
  "LegacyView",
  "LegacyHost",
  "LegacyLifecycle",
  "LegacyRoute",
  // The DOM error bridge built its own banner element; the top-level Preact
  // error boundary renders the shell's banner instead, so this exact call shape
  // is the deleted bridge's signature.
  'createElement("div")',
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
  test("the typed detail is what shipped, and the legacy frontend is gone", async () => {
    if (board === null) return;
    const { baseUrl } = board;
    const bundleSource = await fetchBundleSource(baseUrl);

    // --- Phase E: the typed detail is what shipped -----------------------
    //
    // The detail view is now a Preact component too. These markers prove the
    // compiled binary serves the migrated item view rather than a stale or
    // empty bundle, and that it is built from accessible native controls.
    for (const marker of TYPED_DETAIL_MARKERS) {
      expect(bundleSource, `typed detail marker missing: ${marker}`).toContain(marker);
    }
    for (const marker of TYPED_DETAIL_LABEL_MARKERS) {
      expect(bundleSource, `typed detail label missing: ${marker}`).toContain(marker);
    }
    // The loading, refreshing, empty, and failure states survive, so a slow or
    // missing item is never a blank page, and every failure the hook can
    // publish is a literal in the shipped bytes.
    expect(bundleSource).toContain("Loading item…");
    expect(bundleSource).toContain("Refreshing item…");
    expect(bundleSource).toContain("Item not found");
    for (const message of [
      "Could not load this item. Please try again.",
      "Your change could not be saved. Please try again.",
      "The item could not be deleted. Please try again.",
      "Your latest edits could not be saved, so the item was not deleted.",
      "Label changes could not be saved. Please try again.",
      "Your comment could not be posted. Please try again.",
      "Title cannot be empty.",
      "Title must be 256 characters or fewer.",
      "Description must be 100,000 characters or fewer.",
      // Assembled at runtime from the shared label bound, so the minifier keeps
      // the two halves of the sentence as separate literals.
      "An item can have at most ",
    ]) {
      expect(bundleSource, `detail error message missing: ${message}`).toContain(message);
    }
    // The title input is reachable and named, and the page carries a real
    // heading rather than an unlabelled input.
    expect(bundleSource).toContain('for:"detail-title"');
    expect(bundleSource).toContain("detail-page-title");
    expect(bundleSource).toContain('"aria-label"');
    // The description is a real tablist with Preview/Edit tabs and panels.
    expect(bundleSource).toContain("tablist");
    expect(bundleSource).toContain("tabpanel");
    expect(bundleSource).toContain("aria-selected");
    // The comment composer is a real ARIA combobox over a listbox of mention
    // options, so @-mentions are usable from the keyboard.
    expect(bundleSource).toContain("combobox");
    expect(bundleSource).toContain("aria-autocomplete");
    expect(bundleSource).toContain("aria-activedescendant");
    expect(bundleSource).toContain("listbox");
    // The view is built from native controls and mirrors the server's bounds,
    // and labels are picked from a searchable combobox over the catalogue.
    expect(bundleSource).toContain('"textarea"');
    expect(bundleSource).toContain("Search or create label");
    expect(bundleSource).toContain("ui-command-list");
    expect(bundleSource).toContain("maxLength");
    expect(bundleSource).toContain("autoComplete");
    expect(bundleSource).toContain("256");
    expect(bundleSource).toContain("1e5");
    expect(bundleSource).toContain("64");
    expect(bundleSource).toContain("20");

    // The legacy detail module is not bundled: its inline-markdown scanner, its
    // LCS diff helpers, its imperative render functions, and the serial-queue
    // helper only it imported are all gone.
    for (const signature of LEGACY_DETAIL_SIGNATURES) {
      expect(bundleSource, `legacy detail signature present: ${signature}`).not.toContain(signature);
    }
    // No former detail module URL is served, and none became a ghost route.
    for (const path of [
      "/assets/detail.js",
      "/assets/features/detail.js",
      "/assets/features/detail/index.js",
      "/assets/features/detail/DetailView.js",
      "/assets/features/detail/data.js",
      "/assets/features/detail/components.js",
    ]) {
      expect((await fetch(`${baseUrl}${path}`)).status, path).toBe(404);
    }

    // --- Phase F: the legacy frontend is not in the shipped bytes ----------
    //
    // The deleted modules and the shell's compatibility surfaces are asserted
    // absent from what the executable actually serves. `mount:` is the registry
    // shape that would prove a registrant can still bypass the component host,
    // and the rest are the bridge's own names and calls.
    for (const marker of DELETED_LEGACY_BUNDLE_MARKERS) {
      expect(bundleSource, `deleted legacy marker present: ${marker}`).not.toContain(marker);
    }
    expect(legacyMountKeys(bundleSource)).toEqual([]);
    // Exactly one registration shape remains: `kind: "component"` with a
    // renderer, once per route and no more.
    expect(bundleSource.split('kind:"component"').length - 1).toBe(6);
    // One SSE path and one API client path, unchanged by the deletion.
    expect(bundleSource.split("api/events").length - 1).toBe(1);

    // No router or state library rode along, and React itself is absent.
    for (const signature of ["preact-router", "preact/compat", "TanStack", "QueryClient", "zustand", "redux"]) {
      expect(bundleSource, `disallowed library present: ${signature}`).not.toContain(signature);
    }
    expect(bundleSource).not.toContain("react-dom");
    // No third-party host, and no remote URL literal beyond the XML namespace
    // identifiers Preact passes to `createElementNS` — an identifier, not a
    // request target, exactly as the favicon's SVG namespace is.
    for (const host of ["cdn.jsdelivr.net", "unpkg.com", "cdnjs.cloudflare.com", "esm.sh", "googleapis.com"]) {
      expect(bundleSource, `third-party host present: ${host}`).not.toContain(host);
    }
    const namespaceIdentifiers = [
      "http://www.w3.org/2000/svg",
      "http://www.w3.org/1998/Math/MathML",
      "http://www.w3.org/1999/xhtml",
    ];
    for (const match of bundleSource.matchAll(/["']([a-zA-Z][a-zA-Z0-9+.-]*:\/\/[^"'\s]{0,120})["']/g)) {
      expect(namespaceIdentifiers, `unexpected remote URL literal: ${match[1]!}`).toContain(match[1]!);
    }

  }, 30_000);
});
