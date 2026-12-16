// Compiled binary shell: document, assets, bundle chrome, stylesheet
// Exercises the compiled single binary; skips automatically when dist/workboard
// has not been built (bun run build). The bundle is the only place the *shipped*
// artifact is checked, so these assertions run on the bytes the executable serves.
import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { skipWithoutBinary } from "../helpers/e2e/skipWithoutBinary";
import { startBinaryBoard } from "../helpers/e2e/startBinaryBoard";
import type { BinaryBoard } from "../helpers/e2e/startBinaryBoard";

// Markers of the Phase A placeholder shell that Phase B replaced. None may
// survive in the compiled bundle or the served document.
const PHASE_A_MARKERS = ["preact-marker", "phase-a", "Preact browser build active"] as const;

// --- Phase F: the legacy frontend is deleted ---------------------------------
//
// The compiled binary embeds the browser bundle, so this is the only place the
// *shipped* artifact is checked for the deletion itself. The source-tree suite
// proves the modules are off disk and out of the import graph; this proves the
// bytes the executable serves carry none of their signatures, that their former
// URLs are still 404s at the real route, and that the public asset contract —
// one bundle at one fixed path, one stylesheet, no external dependency — is
// exactly what it was before the deletion.

// Former module URLs for the deleted sources. None may become a ghost route, and
// `/assets/app.js` is deliberately absent: that is the one bundle path that *is*
// served, and it shares a basename with the deleted `src/web/app.js` module
// without sharing its URL.
const DELETED_LEGACY_PATHS = [
  "/assets/board.js",
  "/assets/list.js",
  "/assets/detail.js",
  "/assets/legacy-bridge.js",
  "/assets/views.js",
  "/assets/views.ts",
  "/assets/shell/LegacyView.js",
  "/assets/shell/LegacyView.tsx",
  "/app.js",
] as const;

// The one JavaScript and one CSS bundle path, plus the document. Anything the
// page loads is one of these; anything else is a 404.
const FIXED_ASSET_PATHS = ["/", "/index.html", "/assets/app.js", "/assets/styles.css"] as const;

// Third-party origins that must never appear in a served asset, so the single
// executable stays genuinely offline.
const THIRD_PARTY_ASSET_HOSTS = [
  "cdn.jsdelivr.net",
  "unpkg.com",
  "cdnjs.cloudflare.com",
  "esm.sh",
  "skypack.dev",
  "googleapis.com",
  "gstatic.com",
  "fonts.googleapis.com",
] as const;

let board: BinaryBoard | null = null;

setDefaultTimeout(30_000);

beforeAll(async () => {
  if (!skipWithoutBinary()) board = await startBinaryBoard();
});

afterAll(async () => {
  await board?.stop();
});

describe("Compiled binary shell", () => {
  test("serves the document, the fixed asset surface, and the stylesheet", async () => {
    if (board === null) return;
    const { baseUrl } = board;
    const shell = await fetch(`${baseUrl}/`);
    expect(shell.status).toBe(200);
    const shellHtml = await shell.text();
    // The document is only the application host plus the two fixed bundles.
    expect(shellHtml.match(/<div\b[^>]*id="app"/g)?.length).toBe(1);
    expect(shellHtml).toContain('src="/assets/app.js"');
    expect(shellHtml).toContain('href="/assets/styles.css"');
    expect(shellHtml.match(/<script\b/g)?.length).toBe(1);
    expect(shellHtml).toContain("<title>Tachikoma</title>");
    const shellReferences = [...shellHtml.matchAll(/(?:href|src)="([^"]*)"/g)].map((match) => match[1]!);
    expect(shellReferences.filter((value) => !value.startsWith("data:")).sort()).toEqual([
      "/assets/app.js",
      "/assets/styles.css",
    ]);
    // One script, one stylesheet: the page has no second entry point it could
    // use to load a legacy module as its own page script.
    expect(shellHtml.match(/<script\b/g)?.length).toBe(1);
    expect(shellHtml.match(/<link\b[^>]*rel="stylesheet"/g)?.length).toBe(1);
    for (const value of shellReferences) {
      expect(value, "remote reference").not.toMatch(/^(https?:)?\/\//);
    }
    for (const marker of PHASE_A_MARKERS) {
      expect(shellHtml, marker).not.toContain(marker);
    }

    // The public asset surface stays fixed at exactly these four paths; each
    // is compiled into the binary, so a missing one breaks the UI at runtime
    // with no build error.
    const assets = await Promise.all(
      FIXED_ASSET_PATHS.map(async (path) => ({ path, response: await fetch(`${baseUrl}${path}`) })),
    );
    for (const { path, response } of assets) {
      expect(response.status, path).toBe(200);
      expect((await response.text()).length, path).toBeGreaterThan(0);
    }
    // Only those four: no other path serves anything, and in particular the
    // legacy module URLs are gone rather than surviving as ghost routes.
    for (const path of [
      "/assets/api.js",
      "/assets/ui-state.js",
      "/assets/shell/AppShell.js",
      "/assets/features/list.js",
      "/assets/features/list/index.js",
      "/assets/features/list/ListView.js",
      "/assets/app.js.map",
      ...DELETED_LEGACY_PATHS,
    ]) {
      expect((await fetch(`${baseUrl}${path}`)).status, path).toBe(404);
    }
    // Phase F: the deleted modules are gone over HTTP, not merely unimported.
    // Each answers 404 with no JavaScript content type, so a stale document
    // could not load one even if it still referenced it.
    for (const path of DELETED_LEGACY_PATHS) {
      const response = await fetch(`${baseUrl}${path}`);
      expect(response.status, path).toBe(404);
      expect(response.headers.get("content-type") ?? "", path).not.toContain("javascript");
    }


    const bundle = await fetch(`${baseUrl}/assets/app.js`);
    expect(bundle.headers.get("content-type")).toContain("text/javascript");
    const bundleSource = await bundle.text();
    // Phase B: the Preact application shell is compiled in — branding, the
    // labeled primary navigation, sign-out, and the live status indicator.
    expect(bundleSource).toContain("Tachikoma");
    expect(bundleSource).toContain("Tachikoma home");
    expect(bundleSource).toContain("Primary navigation");
    expect(bundleSource).toContain("Sign out");
    expect(bundleSource).toContain("live-indicator");
    // It renders into the single #app host, and the live feed is the REST
    // event stream with the token kept in browser storage.
    expect(bundleSource).toContain("Tachikoma application host is missing");
    expect(bundleSource).toContain("api/events");
    expect(bundleSource).toContain("localStorage");
    expect(bundleSource).toContain("sessionStorage");
    // The Phase A placeholder shell is gone, and the old side-effectful app.js
    // shell is not the live shell.
    for (const marker of PHASE_A_MARKERS) {
      expect(bundleSource, marker).not.toContain(marker);
    }
    expect(bundleSource).not.toContain("app.replaceChildren");
    expect(bundleSource).not.toContain("function renderShell");
    // Exactly one live transport: the fetch-based SSE client. EventSource
    // cannot carry the bearer header and WebSocket was never part of this
    // design.
    expect(bundleSource).not.toContain("EventSource");
    expect(bundleSource).not.toContain("WebSocket");


    const styles = await fetch(`${baseUrl}/assets/styles.css`);
    expect(styles.headers.get("content-type")).toContain("text/css");
    const stylesSource = await styles.text();
    expect(stylesSource.length).toBeGreaterThan(0);
    // One CSS bundle: everything is concatenated in, so the page makes no
    // second stylesheet request.
    expect(stylesSource).not.toContain("@import");
    // The shadcn semantic tokens with the --wb-* names as aliases over them,
    // dark mode, reduced motion, and visible keyboard focus all compiled in.
    expect(stylesSource).toContain("--background:");
    expect(stylesSource).toContain("--primary:");
    expect(stylesSource).toMatch(/--wb-color-canvas-default:var\(--/);
    expect(stylesSource).toContain("@media (prefers-color-scheme:dark)");
    expect(stylesSource).toContain("[data-theme=dark]");
    expect(stylesSource).toContain("@media (prefers-reduced-motion:reduce)");
    expect(stylesSource).toContain(":focus-visible");
    // Every custom property the shipped stylesheet consumes is declared in
    // it, so nothing silently falls back to `initial`. Three are set inline by
    // the views that render them (a label's and an avatar's own colour, and a
    // compose review row's nesting depth).
    expect(stylesSource).toContain(".live-indicator");
    const consumedTokens = new Set([...stylesSource.matchAll(/var\((--[A-Za-z0-9_-]+)/g)].map((match) => match[1]!));
    expect(consumedTokens.size).toBeGreaterThan(50);
    const declaredTokens = new Set([...stylesSource.matchAll(/(?:^|[;{\s])(--[A-Za-z0-9_-]+):/g)].map((match) => match[1]!));
    for (const token of consumedTokens) {
      if (token === "--label-color" || token === "--avatar-bg" || token === "--compose-depth") continue;
      expect(declaredTokens.has(token), `consumed custom property never declared: ${token}`).toBe(true);
    }
    // `--canvas-default:` also matches inside `--wb-color-canvas-default:`, so
    // the check is on the exact declaration and the exact `var()` reference.
    for (const alias of ["--canvas-default", "--fg-muted", "--focus-outline", "--header-bg"]) {
      expect(stylesSource, `legacy alias referenced: ${alias}`).not.toContain(`var(${alias})`);
      expect(stylesSource, `legacy alias defined: ${alias}`).not.toMatch(new RegExp(`(^|[;{])${alias}:`));
    }
    // Every view's class names resolve against this same single stylesheet.
    for (const selector of [
      ".app-layout", ".sidebar", ".page-header", ".ui-btn", ".ui-dialog", ".ui-popover", ".ui-command-list",
      ".bl-table", ".board-column", ".board-card", ".bd-card-top", ".list-table", ".wl-bulkbar",
      ".mine-view", ".dv-props-body", ".dv-crumbs", ".insights-",
    ]) {
      expect(stylesSource, `selector missing from stylesheet: ${selector}`).toContain(selector);
    }
    // The stylesheet still fetches nothing at all, after all three migrations.
    expect(stylesSource).not.toContain("@font-face");
    expect(stylesSource).not.toContain("url(");
    for (const host of THIRD_PARTY_ASSET_HOSTS) {
      expect(stylesSource, `third-party host in stylesheet: ${host}`).not.toContain(host);
    }

  }, 30_000);
});
