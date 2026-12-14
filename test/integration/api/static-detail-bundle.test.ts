// Part of the static web shell suite (split from the original static.test.ts).
import { describe, expect, test } from "bun:test";
import { STATIC_ASSETS } from "../../../src/web/static-assets";
import { contains } from "../../helpers/static/contains";
import { occurrences } from "../../helpers/static/occurrences";
import { legacyMountKeys } from "../../helpers/static/legacyMountKeys";
import { viewClassNames } from "../../helpers/static/viewClassNames";
import { stylesheetHasClass } from "../../helpers/static/stylesheetHasClass";
import { startWithStatic } from "../../helpers/static/startWithStatic";
import { referencedPaths } from "../../helpers/static/referencedPaths";
import { shellMarkers } from "../../helpers/static/shellMarkers";
import { boardMarkers } from "../../helpers/static/boardMarkers";
import { listMarkers } from "../../helpers/static/listMarkers";
import { detailMarkers } from "../../helpers/static/detailMarkers";

const { HTML_TYPE, JS_TYPE, CSS_TYPE, EXPECTED_PATHS, PHASE_A_MARKERS, THIRD_PARTY_HOSTS, DISALLOWED_LIBRARY_SIGNATURES } = shellMarkers;
const { TYPED_BOARD_MARKERS, LEGACY_BOARD_SIGNATURES } = boardMarkers;
const { TYPED_LIST_MARKERS, TYPED_LIST_LABEL_MARKERS, LEGACY_LIST_SIGNATURES } = listMarkers;
const { TYPED_DETAIL_MARKERS, TYPED_DETAIL_LABEL_MARKERS, TYPED_DETAIL_ERROR_MARKERS, TYPED_DETAIL_CONTROL_MARKERS, LEGACY_DETAIL_SIGNATURES } = detailMarkers;

// -----------------------------------------------------------------------------
// Phase E — the typed detail
//
// Phase E is a replacement, not an addition: `src/web/features/detail/*` renders
// the detail view as a Preact component registered as `kind: "component"`, and
// the legacy `src/web/detail.js` module is no longer part of the UI. With it, the
// last `mount` registrant is gone and the bundle has no legacy view left. The two
// failure modes are the same ones Phase C and Phase D guarded, and neither is
// visible to a unit test:
//
//   1. The replacement silently does not ship — the bundle is built from a
//      different entrypoint, or a stale asset table is embedded — so `#/item/:id`
//      renders nothing and no build error is raised.
//   2. The legacy module ships *alongside* the new component, re-registering the
//      `detail` view with a `mount` and restoring a second set of imperative
//      title, label, comment, and history handlers.
//
// The Board and List contracts must survive the migration unchanged, so those are
// re-asserted here rather than assumed from the Phase C and D blocks.
// -----------------------------------------------------------------------------
describe("typed detail bundle (Phase E)", () => {
  test("the served bundle carries the typed detail view's markers", () => {
    const js = STATIC_ASSETS["/assets/app.js"]!.body;

    // The header, controls, label editor, tabs, composer, comments, and history
    // the components render.
    for (const marker of TYPED_DETAIL_MARKERS) {
      expect(contains(js, marker), `typed detail marker missing: ${marker}`).toBe(true);
    }
    // The loading, refreshing, empty, and not-found states survive the migration,
    // so a slow or missing item is never a blank page.
    expect(js).toContain("Loading item…");
    expect(js).toContain("Refreshing item…");
    expect(js).toContain("Item not found");
    expect(js).toContain("Retry");
  });

  test("the typed detail view's accessible names and states ship", () => {
    const js = STATIC_ASSETS["/assets/app.js"]!.body;

    for (const marker of TYPED_DETAIL_LABEL_MARKERS) {
      expect(contains(js, marker), `accessible-name marker missing: ${marker}`).toBe(true);
    }
    // The view announces its own state through one polite live region and its
    // failures through an assertive alert, and the mention combobox exposes the
    // full ARIA combobox contract rather than a plain textarea.
    expect(js).toContain("aria-live");
    expect(js).toContain("aria-atomic");
    expect(js).toContain("combobox");
    expect(js).toContain("aria-autocomplete");
    expect(js).toContain("aria-activedescendant");
    expect(js).toContain("aria-expanded");
    // The description tabs are a real tablist whose panels are labelled by them.
    expect(js).toContain("tablist");
    expect(js).toContain("tabpanel");
    expect(js).toContain("aria-selected");
    // Every failure the hook can publish is a literal in the bundle, so the user
    // never sees a stale or empty view with no explanation.
    for (const marker of TYPED_DETAIL_ERROR_MARKERS) {
      expect(contains(js, marker), `detail error marker missing: ${marker}`).toBe(true);
    }
    // No raw server or JavaScript error text may reach the user: the messages
    // above, plus the generic API-error copy, are the whole set the view can
    // display. (`TypeError` itself does appear in the bundle as the type thrown
    // by a programming-error guard, which is not user-facing text.)
    expect(js).not.toContain("[object Object]");
    expect(js).not.toContain("Failed to fetch");
    expect(js).not.toContain("SyntaxError");
    expect(js).not.toContain("is not a function");
  });

  test("the detail view is built from native controls and server-mirrored limits", () => {
    const js = STATIC_ASSETS["/assets/app.js"]!.body;
    const css = STATIC_ASSETS["/assets/styles.css"]!.body;

    for (const marker of TYPED_DETAIL_CONTROL_MARKERS) {
      expect(contains(js, marker), `detail control marker missing: ${marker}`).toBe(true);
    }
    // The title and description inputs carry the server's own bounds, so a
    // too-long value is refused before it can become a 400.
    expect(js).toContain("256");
    expect(js).toContain("1e5");
    expect(js).toContain("64");
    expect(js).toContain("20");
    // The label editor is offered the catalogue through the design system's
    // command combobox (a searchable listbox that can also create a label), and
    // the mention listbox is keyed by the participant id the server sent.
    expect(js).toContain("Search or create label…");
    expect(js).toContain("No labels match.");
    expect(js).toContain("ui-command-list");
    expect(js).toContain("listbox");
    expect(js).toContain("#/backlog");

    // The detail view's class names resolve against the one served stylesheet.
    for (const selector of [
      "dv-title-field",
      "dv-title",
      "dv-props-body",
      "dv-labels",
      "dv-segmented",
      "dv-body-input",
      "detail-comments",
      "detail-history",
      "mention-list",
      "mention-option",
      "diff-box",
    ]) {
      expect(stylesheetHasClass(css, selector), `detail selector missing from stylesheet: ${selector}`).toBe(true);
    }
    // And no other `dv-*` class the view renders is left without a rule. These
    // few are deliberately unstyled semantic containers or text hooks whose
    // layout comes from a shared parent rule (`.dv-section-head`, `.dv-card`,
    // the Button variant); a new unstyled name has to be added here knowingly.
    const unstyled = [...viewClassNames("features/detail")]
      .filter((name) => name.startsWith("dv-") && !stylesheetHasClass(css, name))
      .sort();
    expect(unstyled, "detail classes with no stylesheet rule").toEqual([
      "dv-description",
      "dv-more",
      "dv-progress-text",
      "dv-subitems",
    ]);
  });

  test("the detail view is registered as a Preact component, not a legacy mount", () => {
    const js = STATIC_ASSETS["/assets/app.js"]!.body;

    // `features/detail/index.ts` registers `{ kind: "component", component }`.
    // The strings survive minification; the object shape is unit-tested at the
    // source level, so this asserts the component path is the one bundled. Board,
    // list, and detail now sit side by side with identical registration shapes.
    expect(js).toContain('{kind:"component",title:"Item",href:"#/item",hidden:!0,component:');
    expect(js).toContain('{kind:"component",title:"All work",href:"#/list",component:');
    expect(js).toContain('{kind:"component",title:"Board",href:"#/board",component:');
    // The hidden detail route stays reachable from both migrated views.
    expect(js).toContain("#/item/");
    // Exactly one registration of the detail route: a second one would mean two
    // `detail` view definitions competing for the same hash route. The route
    // prefix itself appears once per view that links to an item — both migrated
    // views do — plus the registration, so it is counted rather than assumed.
    expect(occurrences(js, 'title:"Item",href:"#/item"')).toBe(1);
    expect(occurrences(js, "#/item/")).toBeGreaterThanOrEqual(2);
  });

  test("the legacy detail module is not bundled, and no legacy mount remains", () => {
    const js = STATIC_ASSETS["/assets/app.js"]!.body;

    // Source-level names and calls from `src/web/detail.js`. A minifier leaves
    // these alone, so their presence would mean the legacy module is still in the
    // graph — and with it a second `detail` view registration and a second set of
    // imperative title, label, comment, and history handlers.
    for (const signature of LEGACY_DETAIL_SIGNATURES) {
      expect(contains(js, signature), `legacy detail signature present: ${signature}`).toBe(false);
    }
    // With detail migrated, no view definition carries a `mount` any more: the
    // registry's legacy path has no remaining registrant. The only `mount:`
    // substring left in the bundle is Preact's own `options.unmount` hook,
    // which legacyMountKeys deliberately does not count.
    expect(legacyMountKeys(js)).toEqual([]);
    expect(js).toContain("unmount:");
    // The typed view's title control is a native, labelled textarea — the
    // component the legacy module's imperative title input was replaced by.
    expect(js).toContain('id:"detail-title",class:"dv-title"');

    // No former module URL serves a second, independently loadable copy of the
    // detail view — neither the legacy source module nor a pre-bundle feature
    // module.
    for (const path of [
      "/assets/detail.js",
      "/assets/features/detail.js",
      "/assets/features/detail/index.js",
      "/assets/features/detail/DetailView.js",
      "/assets/features/detail/data.js",
      "/assets/features/detail/components.js",
    ]) {
      expect(STATIC_ASSETS[path], `detail module URL is served: ${path}`).toBeUndefined();
    }
  });

  test("the Bundle and List contracts survive the detail migration", () => {
    const js = STATIC_ASSETS["/assets/app.js"]!.body;
    const css = STATIC_ASSETS["/assets/styles.css"]!.body;

    // The typed board is unchanged by Phase E.
    for (const marker of TYPED_BOARD_MARKERS) {
      expect(contains(js, marker), `typed board marker missing: ${marker}`).toBe(true);
    }
    expect(js).toContain("Move #");
    expect(js).toContain("Add item to");
    for (const signature of LEGACY_BOARD_SIGNATURES) {
      expect(contains(js, signature), `legacy board signature present: ${signature}`).toBe(false);
    }

    // The typed list is unchanged by Phase E.
    for (const marker of TYPED_LIST_MARKERS) {
      expect(contains(js, marker), `typed list marker missing: ${marker}`).toBe(true);
    }
    for (const marker of TYPED_LIST_LABEL_MARKERS) {
      expect(contains(js, marker), `typed list label missing: ${marker}`).toBe(true);
    }
    for (const signature of LEGACY_LIST_SIGNATURES) {
      expect(contains(js, signature), `legacy list signature present: ${signature}`).toBe(false);
    }
    // The detail route the board's card and the list's row both link through is
    // still the same anchor target.
    expect(occurrences(js, "#/item/")).toBeGreaterThanOrEqual(2);
    expect(css).toContain(".board-card");
    expect(css).toContain(".list-table");
  });

  test("no router, state library, or third-party asset is bundled", () => {
    const js = STATIC_ASSETS["/assets/app.js"]!.body;
    const css = STATIC_ASSETS["/assets/styles.css"]!.body;

    // The Phase C/D exclusions still hold after Phase E: one hash-based shell owns
    // routing and every view's state lives in Preact hooks rather than a store.
    for (const signature of DISALLOWED_LIBRARY_SIGNATURES) {
      expect(contains(js, signature), `disallowed library present: ${signature}`).toBe(false);
    }
    expect(js).not.toContain("react-dom");
    expect(js).not.toContain("ReactDOM");
    for (const host of THIRD_PARTY_HOSTS) {
      expect(contains(js, host), `third-party host in JavaScript: ${host}`).toBe(false);
      expect(contains(css, host), `third-party host in stylesheet: ${host}`).toBe(false);
    }
    // Still exactly one event-feed owner and one transport after the migration.
    expect(occurrences(js, "api/events")).toBe(1);
    expect(js).not.toContain("EventSource");
    expect(js).not.toContain("WebSocket");
  });

  test("the public asset contract is unchanged by the detail migration", () => {
    // Phase E swapped the detail renderer only. The asset table, the fixed path
    // set, and the content types must be the same two-artifact contract: exactly
    // one JavaScript bundle and one stylesheet.
    expect(Object.keys(STATIC_ASSETS).sort()).toEqual([...EXPECTED_PATHS].sort());
    expect(STATIC_ASSETS["/assets/app.js"]?.contentType).toBe(JS_TYPE);
    expect(STATIC_ASSETS["/assets/styles.css"]?.contentType).toBe(CSS_TYPE);
    expect(STATIC_ASSETS["/"]?.contentType).toBe(HTML_TYPE);
    expect(STATIC_ASSETS["/"]!.body).toBe(STATIC_ASSETS["/index.html"]!.body);

    // The document still loads exactly one script and one stylesheet, and the
    // bundle pair is still the only pair the page fetches.
    const html = STATIC_ASSETS["/"]!.body;
    const networkPaths = referencedPaths(html).filter((value) => !value.startsWith("data:"));
    expect(networkPaths.sort()).toEqual(["/assets/app.js", "/assets/styles.css"]);
    expect(html.match(/<script\b/g)?.length).toBe(1);
    expect(html.match(/<link\b[^>]*rel="stylesheet"/g)?.length).toBe(1);
    // One concatenated stylesheet: the detail styles are compiled into it rather
    // than fetched as a second file.
    expect(STATIC_ASSETS["/assets/styles.css"]!.body).not.toContain("@import");
  });

  test("branding survives the detail migration", () => {
    const js = STATIC_ASSETS["/assets/app.js"]!.body;
    const html = STATIC_ASSETS["/"]!.body;

    // The Phase B branding contract is unchanged by Phase E.
    expect(js).toContain("MissionControl");
    expect(js).toContain("MissionControl home");
    expect(js).toContain("Primary navigation");
    expect(js).toContain("Sign out");
    expect(js).toContain("live-indicator");
    expect(html).toContain("<title>MissionControl</title>");
    expect(html).toContain('id="app"');

    // And the Phase A placeholder shell is still absent.
    for (const marker of PHASE_A_MARKERS) {
      expect(js, marker).not.toContain(marker);
    }
  });

  test("the typed detail view renders against a live server at the fixed asset paths", async () => {
    // The markers above are asserted on the embedded table; this proves the same
    // bytes reach a browser over the real route, under the same content type and
    // cache policy, after the detail migration.
    const server = startWithStatic();
    try {
      const bundle = await fetch(`${server.url}/assets/app.js`);
      expect(bundle.status).toBe(200);
      expect(bundle.headers.get("content-type")).toBe(JS_TYPE);
      expect(bundle.headers.get("cache-control")).toBe("no-cache");
      const served = await bundle.text();
      expect(served).toBe(STATIC_ASSETS["/assets/app.js"]!.body);
      // The typed detail view's structure is in what the browser actually
      // receives, and the legacy module's helpers are not.
      expect(served).toContain("dv-title-field");
      expect(served).toContain("Mention suggestions");
      expect(served).toContain("Could not load this item. Please try again.");
      expect(served).not.toContain("renderMarkdown");
      expect(served).not.toContain("diffCounts");

      // Every former detail module URL stays a 404 rather than becoming a second,
      // independently loadable copy of the item view.
      for (const path of ["/assets/detail.js", "/assets/features/detail/index.js", "/assets/features/detail/DetailView.js"]) {
        const legacy = await fetch(`${server.url}${path}`);
        expect(legacy.status, path).toBe(404);
        expect(legacy.headers.get("content-type") ?? "", path).not.toContain("javascript");
      }

      // The stylesheet the typed detail view's class names resolve against is
      // served from the same fixed path.
      const styles = await fetch(`${server.url}/assets/styles.css`);
      expect(styles.status).toBe(200);
      expect(styles.headers.get("content-type")).toBe(CSS_TYPE);
      const servedCss = await styles.text();
      expect(servedCss).toContain(".dv-title-field");
      expect(servedCss).toContain("detail-history");
      expect(servedCss).toContain("mention-list");
    } finally {
      server.stop();
    }
  });
});
