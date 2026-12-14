// -----------------------------------------------------------------------------
// Phase E — the typed detail
//
// Phase E moves detail rendering out of the legacy `src/web/detail.js` module
// and into `src/web/features/detail/*`, registered through the same view
// registry as a Preact component. As with the board and the list, the bundle is
// minified, so nothing below may depend on a minified identifier, a formatting
// choice, or a helper's internal variable name. Every marker is either a literal
// that survives minification — a class name, an ARIA attribute, a visible string
// — or a DOM API the detail view must call.
// -----------------------------------------------------------------------------

// Product markers of the typed detail view: the header and its editable title,
// the field controls, the label editor, the description tabs, the comment
// composer with its mention listbox, the comment list, and the history card.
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

// The accessible names and roles the typed detail view carries. These are the
// user-visible strings, so they are contract rather than implementation: both
// the tab labels and the failure copy ship as literals because a Preact bundle
// contains no HTML source text.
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

// The failure states the typed detail hook publishes. They survive minification
// and are the strings a user actually sees, so a silent blank page is a
// regression this catches.
const TYPED_DETAIL_ERROR_MARKERS = [
  "Could not load this item. Please try again.",
  "Your change could not be saved. Please try again.",
  "The item could not be deleted. Please try again.",
  "Your latest edits could not be saved, so the item was not deleted.",
  "Label changes could not be saved. Please try again.",
  "Your comment could not be posted. Please try again.",
  "Title cannot be empty.",
  "Title must be 256 characters or fewer.",
  "Description must be 100,000 characters or fewer.",
  // The label bound is assembled at runtime from the shared constant, so the
  // minifier keeps the two halves of the sentence as separate literals.
  "An item can have at most ",
] as const;

// The typed detail view is built from native controls and real Preact slots.
// These are asserted as element-type strings, since a Preact bundle holds no
// `<input` tag text.
const TYPED_DETAIL_CONTROL_MARKERS = [
  '"input"',
  '"textarea"',
  '"select"',
  '"option"',
  "onInput",
  "onChange",
  "onKeyDown",
  "maxLength",
  "autoComplete",
] as const;

// Signatures of the legacy `src/web/detail.js` module that the typed component
// replaced. These are source-level names and calls, so a minifier leaves them
// alone — which is exactly why their presence would mean the legacy module is
// still in the graph, re-registering the `detail` view as a legacy `mount` and
// building a second copy of the same controls with imperative listeners.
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

// Third-party origins that must never appear in a served asset. A CDN script,

export const detailMarkers = {
  TYPED_DETAIL_MARKERS,
  TYPED_DETAIL_LABEL_MARKERS,
  TYPED_DETAIL_ERROR_MARKERS,
  TYPED_DETAIL_CONTROL_MARKERS,
  LEGACY_DETAIL_SIGNATURES,
} as const;
