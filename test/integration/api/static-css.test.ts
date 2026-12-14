// Part of the static web shell suite (split from the original static.test.ts).
import { describe, expect, test } from "bun:test";
import { STATIC_ASSETS } from "../../../src/web/static-assets";
import { themeBlocks } from "../../helpers/static/themeBlocks";
import { definedCustomProperties } from "../../helpers/static/definedCustomProperties";
import { inlineCustomProperties } from "../../helpers/static/inlineCustomProperties";
import { shellMarkers } from "../../helpers/static/shellMarkers";

const { SEMANTIC_THEME_TOKENS, LITERAL_COLOUR } = shellMarkers;

describe("static web shell: stylesheet", () => {
  test("the served stylesheet is the shadcn semantic token contract, with --wb-* aliases over it", () => {
    const css = STATIC_ASSETS["/assets/styles.css"]!.body;
    const { light, osDark, pinnedDark } = themeBlocks(css);

    // The semantic core components consume instead of hard-coded theme values.
    // Each is *defined* with a real value in :root — a `var(...)` there would
    // mean the core is itself an alias and every component silently falls back
    // — and is re-declared by both dark blocks, so no surface stays light-only.
    for (const token of SEMANTIC_THEME_TOKENS) {
      const value = light.get(token);
      expect(value, `${token} is not defined in :root`).toBeDefined();
      expect(value, `${token} is an alias in :root, not a value`).not.toMatch(/^var\(/);
      expect(osDark.has(token), `${token} is not re-declared for the OS dark preference`).toBe(true);
      expect(pinnedDark.has(token), `${token} is not re-declared for data-theme=dark`).toBe(true);
    }
    // Non-colour tokens are real lengths, not empty or inherited values.
    expect(light.get("--radius")).toMatch(/^\.?\d/);
    expect(light.get("--wb-control-medium")).toMatch(/^\.?\d/);

    // Layer 2: the --wb-* names the feature CSS predates the design system with
    // survive as aliases onto layer 1, so they follow the theme by indirection.
    for (const alias of [
      "--wb-color-canvas-default",
      "--wb-color-canvas-subtle",
      "--wb-color-canvas-inset",
      "--wb-color-fg-default",
      "--wb-color-fg-muted",
      "--wb-color-border-default",
      "--wb-color-border-muted",
      "--wb-color-accent-emphasis",
      "--wb-color-focus-outline",
      "--wb-color-danger-fg",
      "--wb-color-success-fg",
      "--wb-shadow-small",
      "--wb-shadow-medium",
      "--wb-radius-medium",
    ]) {
      const value = light.get(alias);
      expect(value, `${alias} alias is not defined`).toBeDefined();
      expect(value, `${alias} does not point at the semantic layer`).toContain("var(--");
    }
    // An alias resolves to a token the core really defines — never to a name
    // that a token rename has orphaned.
    for (const [name, value] of light) {
      if (!name.startsWith("--wb-")) continue;
      for (const target of value.matchAll(/var\((--[a-z0-9-]+)/g)) {
        expect(light.has(target[1]!), `${name} aliases an undefined token ${target[1]}`).toBe(true);
      }
    }
    // A --wb-color-* alias holding a literal colour would paint the same in both
    // themes. The one exception is deliberate: avatar initials sit on a
    // saturated chip in either theme, so they stay near-white.
    const literalColourAliases = [...light]
      .filter(([name, value]) => name.startsWith("--wb-color-") && !value.includes("var(--") && LITERAL_COLOUR.test(value))
      .map(([name]) => name);
    expect(literalColourAliases).toEqual(["--wb-color-avatar-fg"]);
    // The alias layer is theme-agnostic: dark mode only overrides the core.
    for (const name of [...osDark.keys(), ...pinnedDark.keys()]) {
      expect(name, `dark block overrides an alias: ${name}`).not.toStartWith("--wb-");
    }

    // One bundle carries the whole stylesheet: no @import survives to fetch a
    // second same-origin (or third-party) file at runtime.
    expect(css).not.toContain("@import");
  });

  test("the stylesheet carries dark mode, reduced motion, and focus behavior", () => {
    const css = STATIC_ASSETS["/assets/styles.css"]!.body;

    // Theme integration overrides tokens rather than component selectors.
    expect(css).toContain("color-scheme:light dark");
    expect(css).toContain("@media (prefers-color-scheme:dark)");
    expect(css).toMatch(/:root:not\(\[data-theme=light\]\)/);
    expect(css).toMatch(/:root\[data-theme=light\]/);
    expect(css).toMatch(/:root\[data-theme=dark\]/);
    expect(css).toContain("color-scheme:light");
    expect(css).toContain("color-scheme:dark");
    // The dark blocks re-declare the semantic core with real values, under the
    // :root theme selectors rather than component selectors.
    const { light, osDark, pinnedDark } = themeBlocks(css);
    for (const token of ["--background", "--foreground", "--card", "--primary", "--muted-foreground", "--border", "--ring"]) {
      const lightValue = light.get(token);
      const darkValue = osDark.get(token);
      expect(darkValue, `${token} missing from the dark block`).toBeDefined();
      expect(darkValue, `${token} is an alias in the dark block`).not.toMatch(/^var\(/);
      // A different value from the light one, so the override is a real theme
      // and not a copy of the default block.
      expect(darkValue, `${token} is identical in light and dark`).not.toBe(lightValue);
    }
    // The OS-preference block and the pinned data-theme=dark block are one
    // palette declared twice; they must not drift apart.
    expect(Object.fromEntries(pinnedDark)).toEqual(Object.fromEntries(osDark));
    // Dark mode never introduces a token light mode lacks: every override has a
    // default, so a light page can never consume an undefined variable.
    for (const name of osDark.keys()) {
      expect(light.has(name), `dark-only token: ${name}`).toBe(true);
    }

    // Motion is opt-out: transitions and animations collapse when the user asks
    // for reduced motion.
    const motionIndex = css.indexOf("@media (prefers-reduced-motion:reduce)");
    expect(motionIndex).toBeGreaterThanOrEqual(0);
    const motionBlock = css.slice(motionIndex);
    expect(motionBlock).toContain("transition-duration");
    expect(motionBlock).toContain("animation-duration");
    expect(motionBlock).toContain("!important");

    // Keyboard focus stays visible on both layers: the tokenized base layer and
    // the legacy feature layer that has not migrated yet. Minification splits
    // the comma-separated legacy selector into separate rules, so count rules
    // rather than expecting one exact string.
    expect(css).toContain(":focus-visible");
    expect((css.match(/:focus-visible/g) ?? []).length).toBeGreaterThanOrEqual(3);
    expect(css).toContain("outline:2px solid var(--wb-color-focus-outline)");
  });

  test("every custom property the stylesheet consumes resolves to a defined token", () => {
    const css = STATIC_ASSETS["/assets/styles.css"]!.body;

    // A rule that paints through `var(--x)` where nothing defines `--x` silently
    // falls back to `initial` — a transparent background, an invisible border —
    // and no build step notices. Every consumed name must be declared by the
    // stylesheet itself (the token layer, or a component's own local custom
    // property), or set inline by the view that renders the element.
    const defined = definedCustomProperties(css);
    const inline = inlineCustomProperties();
    const consumed = new Set([...css.matchAll(/var\(\s*(--[A-Za-z0-9_-]+)/g)].map((match) => match[1]!));
    expect(consumed.size).toBeGreaterThan(50);
    const unresolved = [...consumed].filter((name) => !defined.has(name) && !inline.has(name));
    expect(unresolved, "consumed custom properties with no definition").toEqual([]);
    // The inline escape hatch stays narrow: only names the token layer does not
    // own, so a view cannot paper over a missing theme token from JavaScript.
    const { light } = themeBlocks(css);
    for (const name of inline) {
      expect(light.has(name), `view sets a theme token inline: ${name}`).toBe(false);
    }

    // Every token a theme block declares is consumed by something or is part of
    // the documented semantic contract — the theme layer is not where dead
    // names accumulate unnoticed. (Spot-check the semantic core instead of all
    // 150-odd names: each must reach at least one rule, directly or via alias.)
    for (const token of ["--background", "--foreground", "--border", "--ring", "--primary", "--muted-foreground"]) {
      expect(consumed.has(token), `semantic token never consumed: ${token}`).toBe(true);
    }

    // The pre-token alias names from before the --wb-* layer are gone entirely —
    // not merely unused. (`--success-subtle` and `--danger-subtle` are no longer
    // on this list: they are now real semantic tokens of the shadcn palette.)
    for (const alias of [
      "--canvas-default",
      "--canvas-subtle",
      "--canvas-inset",
      "--fg-default",
      "--fg-muted",
      "--border-default",
      "--border-muted",
      "--accent-fg",
      "--accent-emphasis",
      "--accent-muted",
      "--accent-subtle",
      "--success-fg",
      "--danger-fg",
      "--attention-fg",
      "--attention-subtle",
      "--neutral-emphasis",
      "--shadow-small",
      "--shadow-medium",
      "--focus-outline",
      "--header-bg",
      "--base-white",
    ]) {
      expect(css, `legacy alias consumed: ${alias}`).not.toContain(`var(${alias})`);
      expect(defined.has(alias), `legacy alias defined: ${alias}`).toBe(false);
    }

    // A rule really does paint through the token layer: the board card is the
    // canonical example.
    expect(css).toMatch(/\.board-card\{[^}]*var\(--wb-shadow-small\)/);
  });
});
