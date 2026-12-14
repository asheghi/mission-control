// Part of the static web shell suite (split from the original static.test.ts).
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { STATIC_ASSETS } from "../../../src/web/static-assets";
import { contains } from "../../helpers/static/contains";
import { cssRules } from "../../helpers/static/cssRules";
import { viewClassNames } from "../../helpers/static/viewClassNames";
import { stylesheetHasClass } from "../../helpers/static/stylesheetHasClass";
import { readSourceFolder } from "../../helpers/static/readSourceFolder";
import { WEB_SOURCE_DIR } from "../../helpers/static/webSourceDir";
import { shellMarkers } from "../../helpers/static/shellMarkers";

const { LITERAL_COLOUR } = shellMarkers;

// -----------------------------------------------------------------------------
// Backlog table (nested tree)
//
// The backlog is the shell's default view, and it renders as one aligned table
// whose rows carry the work-item hierarchy: every item with children starts
// collapsed and expands into its own child rows, nested to any depth. The
// markers below are the class names, ARIA states, and visible copy the shipped
// bundle and stylesheet must carry for that to be true in a browser.
// -----------------------------------------------------------------------------
describe("backlog table bundle", () => {
  test("the served bundle carries the nested table's markers", () => {
    const js = STATIC_ASSETS["/assets/app.js"]!.body;

    // The `backlog-*` names are the stable structural hooks (tests and the e2e
    // suite target them); the `bl-*` names are the redesigned table's chrome.
    for (const marker of [
      "backlog-table",
      "backlog-table-scroller",
      "backlog-item-cell",
      "backlog-item-title",
      "backlog-toggle",
      "backlog-root-row",
      "backlog-child-row",
      "bl-indent",
      "bl-child-count",
      "bl-labels",
      "bl-quick-add",
    ]) {
      expect(contains(js, marker), `backlog table marker missing: ${marker}`).toBe(true);
    }
    // The tree is a real table with a caption and column headers, not a list of
    // divs, and it announces its own loading and empty states.
    expect(js).toContain('"table"');
    expect(js).toContain('"caption"');
    expect(js).toContain("colSpan");
    expect(js).toContain("Backlog items in priority order, with sub-items nested under their parent.");
    expect(js).toContain("Loading backlog…");
    expect(js).toContain("Your backlog is empty");
  });

  test("disclosure state ships as ARIA on the toggle, not as styling alone", () => {
    const js = STATIC_ASSETS["/assets/app.js"]!.body;

    // Each parent row owns a button whose expanded state and accessible name
    // describe the sub-tasks it reveals, so the collapsed default is announced
    // rather than merely painted.
    expect(js).toContain("aria-expanded");
    expect(js).toContain("aria-level");
    // The toggle names the region it controls, so the disclosure is a real
    // relationship rather than a state with no destination.
    expect(js).toContain("aria-controls");
    expect(js).toContain("backlog-children-");
    // The toggle's accessible name is built from these two literals, so the
    // direction of the disclosure is announced, not just its state.
    expect(js).toContain("Collapse");
    expect(js).toContain("Expand");
    expect(js).toContain("sub-item");
    expect(js).toContain("sub-items");
    // The indent spacers and the count badge are decorative: the hierarchy is
    // stated by the row's aria-level and the toggle's label instead.
    expect(js).toContain("aria-hidden");
  });

  // Three defects a design review found in the rendered view, each of which a
  // unit test on the data layer could not see. These assert the *served* bundle
  // because every one of them was a bundling or markup mistake, not a logic one.
  test("no escape sequence reaches the DOM as literal text", () => {
    const js = STATIC_ASSETS["/assets/app.js"]!.body;
    const css = STATIC_ASSETS["/assets/styles.css"]!.body;

    // A `\u2026` written inside JSX text or a JSX attribute is not a JS string
    // escape, so it shipped as the five visible characters `u2026`. The real
    // ellipsis must be present, and the escaped spelling must appear nowhere.
    expect(js).toContain("Add to the backlog…");
    expect(js).toContain("Loading backlog…");
    expect(js).toContain("Add a description…");
    expect(js).toContain("Search or create label…");
    for (const [name, body] of [["app.js", js], ["styles.css", css]] as const) {
      expect(body.includes("u2026"), `${name} ships a literal \\u2026`).toBe(false);
    }
  });

  test("an unavailable move control stays focusable and states why", () => {
    const js = STATIC_ASSETS["/assets/app.js"]!.body;

    // A structural "you cannot move this way" is `aria-disabled`, not
    // `disabled`: the control keeps its place in the tab order so a keyboard
    // user still reaches it and hears the reason. `disabled` remains reserved
    // for the transient in-flight state.
    expect(js).toContain("aria-disabled");
    expect(js).toContain("no previous sibling");
    expect(js).toContain("already at the top level");
  });

  test("the backlog view is the shell's default view", () => {
    const js = STATIC_ASSETS["/assets/app.js"]!.body;
    const source = readFileSync(join(WEB_SOURCE_DIR, "shell", "AppShell.tsx"), "utf8");
    const state = readSourceFolder("ui-state");

    // The registration survives, and the shell lands on the backlog when the
    // URL carries no route of its own.
    expect(js).toContain('{kind:"component",title:"Backlog",href:"#/backlog",component:');
    expect(source).toContain('location.hash || "#/backlog"');
    expect(source).not.toContain('location.hash || "#/board"');
    // An unrecognised or hostile hash resolves to the backlog, and the backlog
    // is the fallback when a registry has no board entry at all.
    expect(state).toContain('hash !== "" ? hash : "#/backlog"');
    expect(state).toContain('Object.hasOwn(registry, "backlog") ? "backlog"');
    // The backlog is registered first, which is the order the primary
    // navigation lists: the default view leads.
    const main = readFileSync(join(WEB_SOURCE_DIR, "main.tsx"), "utf8");
    expect(main.indexOf('"./features/backlog"')).toBeLessThan(main.indexOf('"./features/board"'));
    // Rendering the default view is not enough: the address bar has to name it,
    // or the page and the URL disagree and no nav entry is current. The shell
    // canonicalises with a replace (not a push) because the user did not
    // navigate anywhere.
    expect(source).toContain("canonicalHash(views, location.hash)");
    expect(source).toContain("replaceState");
    expect(state).toContain("export function canonicalHash");
  });

  test("the stylesheet resolves every backlog table class, from tokens only", () => {
    const css = STATIC_ASSETS["/assets/styles.css"]!.body;

    // Every `bl-*` class the backlog renders has a rule. `bl-cell-icon` is the
    // one deliberate exception: a column-kind marker on cells that `.bl-cell`
    // already sizes, kept so a future rule can target those columns.
    const unstyled = [...viewClassNames("features/backlog")]
      .filter((name) => name.startsWith("bl-") && !stylesheetHasClass(css, name))
      .sort();
    expect(unstyled, "backlog classes with no stylesheet rule").toEqual(["bl-cell-icon"]);
    for (const selector of ["bl-table", "bl-scroller", "bl-row", "bl-indent", "bl-toggle", "bl-child-count", "bl-labels", "bl-quick-add"]) {
      expect(stylesheetHasClass(css, selector), `backlog selector missing from stylesheet: ${selector}`).toBe(true);
    }
    // The row grid is a real table with its own border model, and the tree's
    // disclosure state is styled from the ARIA state, not a parallel class.
    expect(css).toMatch(/\.bl-table\{[^}]*border-collapse:/);
    expect(css).toMatch(/\.bl-toggle\[aria-expanded=true\]/);
    // Indentation is one spacer per level, each drawing its guide line from the
    // border token, so the tree's depth is not capped by the stylesheet.
    expect(css).toMatch(/\.bl-indent\{[^}]*width:/);
    expect(css).toMatch(/\.bl-indent:before\{[^}]*var\(--border\)/);

    // From tokens only: no backlog rule paints with a literal colour, so the
    // table follows the theme in both light and dark.
    const backlogRules = cssRules(css).filter((rule) => /\.(?:bl|backlog)-/.test(rule.selector));
    expect(backlogRules.length).toBeGreaterThan(20);
    for (const rule of backlogRules) {
      expect(LITERAL_COLOUR.test(rule.body), `literal colour in ${rule.selector}`).toBe(false);
    }
  });
});
