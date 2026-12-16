// -----------------------------------------------------------------------------
// Phase D — the typed list
//
// Phase D moves list rendering out of the legacy `src/web/list.js` module and
// into `src/web/features/list/*`, registered through the same view registry as a
// Preact component. As with the board, the bundle is minified, so nothing below
// may depend on a minified identifier, a formatting choice, or a helper's
// internal variable name. Every marker is a literal that survives minification —
// a class name, an ARIA attribute, a visible string, or a Preact slot-prop name.
// -----------------------------------------------------------------------------

// Product markers of the typed list: the table structure, the filter toolbar, the
// bulk-selection bar, and the pagination footer.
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

// The accessible names and states the typed list carries. These are the
// user-visible strings, so they are contract rather than implementation. Both the
// hidden `<span>` and the `aria-label` fallback forms ship, because a Preact
// bundle contains no HTML source text.
// The faceted filters name themselves at runtime (`Filter by ${facet}` when
// empty, `${title}: ${value}. Change filter` when set), so the minifier keeps
// those halves as separate literals and the bundle is asserted on the halves.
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

// The three list failure states, which the hook renders as its own literal text.
// They survive minification and are the strings a user actually sees.
const TYPED_LIST_ERROR_MARKERS = [
  "Could not load work items. Please try again.",
  "Some filter options could not be loaded.",
  "Workboard returned list data in an unexpected format.",
  "Could not load more work items because pagination did not advance.",
] as const;

// The list refreshes from the shell's single event feed through props. These are
// the native controls the toolbar and selection bar are built from — asserted as
// element-type strings, since a Preact bundle holds no `<select` tag text.
const TYPED_LIST_CONTROL_MARKERS = [
  '"select"',
  '"option"',
  '"input"',
  '"table"',
  '"caption"',
  '"tr"',
  '"td"',
  "onChange",
  "onInput",
  "maxLength",
  "autoComplete",
] as const;

// Signatures of the legacy `src/web/list.js` module that the typed component
// replaced. These are source-level names and calls, so a minifier leaves them
// alone — which is exactly why their presence would mean the legacy module is
// still in the graph, re-registering the `list` view as a legacy `mount` and
// wiring a second set of imperative row handlers.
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

export const listMarkers = {
  TYPED_LIST_MARKERS,
  TYPED_LIST_LABEL_MARKERS,
  TYPED_LIST_ERROR_MARKERS,
  TYPED_LIST_CONTROL_MARKERS,
  LEGACY_LIST_SIGNATURES,
} as const;
