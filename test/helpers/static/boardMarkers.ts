// --- Phase C: the typed board -------------------------------------------------
//
// Phase C moves board rendering out of the legacy `src/web/board.js` module and
// into `src/web/features/board/*`, registered through the same view registry as
// a Preact component. The bundle is minified, so nothing below may depend on a
// minified identifier, a formatting choice, or a helper's internal variable
// name. Every marker is either a literal that survives minification (a class
// name, an ARIA attribute, a visible string) or a DOM API the board must call.

// Product markers of the typed board: the column structure, the card's semantic
// native anchor, the status control, and per-column quick add. The `board-*`
// names are the stable structural hooks; the `bd-*` names are the card chrome
// of the shadcn-style redesign (header row, label strip, footer, quick add).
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

// Markers proving the card's status control is a native form control the
// keyboard can drive, not a div with a click handler.
const TYPED_BOARD_CONTROL_MARKERS = ["aria-labelledby", "Move #", "to status", "Drop"] as const;

// The accessible-name and delegation strings the promoted card carries. These
// are the user-visible text, so they are contract, not implementation. The
// assignee label is assembled at runtime (`Assigned to ${name}, ${kind}`), so
// the minifier keeps the two halves as separate literals and the bundle is
// asserted on those halves rather than on the interpolated whole.
const TYPED_BOARD_LABEL_MARKERS = [
  "Add item to",
  "Assigned to ",
  "Unassigned",
  "1 comment",
  " comments",
] as const;

// Signatures of the legacy `src/web/board.js` module that the typed component
// replaced. These are source-level names, so they survive minification only if
// that module is actually bundled — which is exactly the regression to catch.
// The legacy board wired its drag & drop imperatively with these exact
// listener/classlist calls, and its card carried a `role="link"` + click
// navigation instead of a real anchor.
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

export const boardMarkers = {
  TYPED_BOARD_MARKERS,
  TYPED_BOARD_CONTROL_MARKERS,
  TYPED_BOARD_LABEL_MARKERS,
  LEGACY_BOARD_SIGNATURES,
} as const;
