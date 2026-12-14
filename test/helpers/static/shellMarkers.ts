const HTML_TYPE = "text/html; charset=utf-8";
const JS_TYPE = "text/javascript; charset=utf-8";
const CSS_TYPE = "text/css; charset=utf-8";

// The public surface stays fixed at exactly these four paths. Anything else
// under /assets/ — including the pre-bundle module URLs — must be a 404, so a
// stale index.html cannot quietly keep working against a missing file.
const EXPECTED_PATHS = ["/", "/index.html", "/assets/app.js", "/assets/styles.css"] as const;

// -----------------------------------------------------------------------------
// Phase F — the legacy frontend is deleted, not hidden
//
// Phase C/D/E replaced board, list, and detail one at a time while the legacy
// modules stayed in the tree. Phase F finishes the job: the imperative modules,
// the inert `legacy-bridge.js` DOM/navigation bridge they shared, and the
// `app.js` compatibility re-export surface are removed outright. Three failure
// modes are worth a test apiece, and none is visible to a unit test:
//
//   1. A module is still on disk (so it can be re-imported by a later change)
//      even though nothing serves it.
//   2. A deleted module is still reachable over HTTP, or is still a declared
//      text-asset import in `src/assets.d.ts`.
//   3. A compatibility symbol survives in the bundle — the `mount` host, the
//      `setNavigateRenderer` shell hook, the DOM error bridge — keeping the
//      legacy path alive with no module behind it.
// -----------------------------------------------------------------------------

// The legacy source modules Phase F deletes. Each is asserted absent from the
// source tree, from the served asset surface, and (by its signatures) from the
// bundle.
const DELETED_LEGACY_MODULES = [
  "board.js",
  "list.js",
  "detail.js",
  "legacy-bridge.js",
  "app.js",
  "shell/LegacyView.tsx",
] as const;

// Public URLs for the deleted modules. `app.js` is called out separately below
// because `/assets/app.js` is the one bundle path that *is* served — the
// deleted source module shares its basename but not its URL contract.
const DELETED_LEGACY_MODULE_PATHS = [
  "/assets/board.js",
  "/assets/list.js",
  "/assets/detail.js",
  "/assets/legacy-bridge.js",
  "/assets/views.js",
  "/assets/views.ts",
  "/assets/shell/LegacyView.js",
  "/assets/shell/LegacyView.tsx",
  "/assets/shell/ViewHost.js",
  "/assets/shell/AppShell.js",
  "/assets/legacy-bridge.js.map",
  "/app.js",
] as const;

// Source-tree module URLs that must never be served as their own asset: one
// bundle serves the whole UI, and no shell module must be reachable as an
// independently loadable page script. The deleted legacy modules are the same
// contract, asserted from the same list.
const LEGACY_MODULE_PATHS = [
  "/assets/api.js",
  "/assets/ui-state.js",
  "/assets/public-errors.js",
  "/assets/features/list.js",
  "/assets/features/list/index.js",
  "/assets/features/list/data.js",
  "/assets/features/list/ListView.js",
  "/assets/app.js.map",
  "/assets/ui-state.js.map",
  ...DELETED_LEGACY_MODULE_PATHS,
] as const;

// Markers of the Phase A placeholder shell that Phase B replaced. None of them
// may survive in the served bundle or document.
const PHASE_A_MARKERS = ["preact-marker", "phase-a", "Preact browser build active"] as const;

// a remote font, or an analytics beacon would all show up here.
const THIRD_PARTY_HOSTS = [
  "cdn.jsdelivr.net",
  "unpkg.com",
  "cdnjs.cloudflare.com",
  "esm.sh",
  "skypack.dev",
  "googleapis.com",
  "gstatic.com",
  "fonts.googleapis.com",
  "reactjs.org",
  "preactjs.com",
] as const;

// Router and state-library signatures that Phase C's frozen decisions exclude:
// one hash-based shell owns routing, and board state lives in hooks.
const DISALLOWED_LIBRARY_SIGNATURES = [
  "preact-router",
  "preact/compat",
  "TanStack",
  "QueryClient",
  "createStore",
  "redux",
  "zustand",
  "mobx",
  "nanostores",
] as const;

// The shadcn semantic tokens the design system (`src/web/ui/`) and the redesigned
// views consume. Each must be defined with a real value in :root and re-declared
// by both dark blocks (the OS-preference block and the pinned data-theme=dark
// block), or that surface stays light in dark mode.
const SEMANTIC_THEME_TOKENS = [
  "--background",
  "--foreground",
  "--card",
  "--card-foreground",
  "--popover",
  "--popover-foreground",
  "--primary",
  "--primary-foreground",
  "--secondary",
  "--secondary-foreground",
  "--muted",
  "--muted-foreground",
  "--accent",
  "--accent-foreground",
  "--destructive",
  "--border",
  "--input",
  "--ring",
  "--overlay",
  "--chart-1",
  "--chart-2",
  "--chart-3",
  "--chart-4",
  "--chart-5",
  "--sidebar",
  "--sidebar-foreground",
  "--sidebar-accent",
  "--sidebar-accent-foreground",
  "--sidebar-border",
  "--brand",
  "--info",
  "--info-subtle",
  "--success",
  "--success-subtle",
  "--warning",
  "--warning-subtle",
  "--danger",
  "--danger-subtle",
  "--violet",
  "--violet-subtle",
  "--neutral-subtle",
  "--shadow-xs",
  "--shadow-sm",
  "--shadow-md",
  "--shadow-lg",
  "--shadow-xl",
] as const;

/** A literal colour value: a token that is one paints the same in every theme. */
const LITERAL_COLOUR = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(/;

export const shellMarkers = {
  HTML_TYPE,
  JS_TYPE,
  CSS_TYPE,
  EXPECTED_PATHS,
  DELETED_LEGACY_MODULES,
  DELETED_LEGACY_MODULE_PATHS,
  LEGACY_MODULE_PATHS,
  PHASE_A_MARKERS,
  THIRD_PARTY_HOSTS,
  DISALLOWED_LIBRARY_SIGNATURES,
  SEMANTIC_THEME_TOKENS,
  LITERAL_COLOUR,
} as const;
