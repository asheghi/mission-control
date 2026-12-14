// Part of the static web shell suite (split from the original static.test.ts).
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { STATIC_ASSETS } from "../../../src/web/static-assets";
import { views } from "../../../src/web/views/views";
import "../../../src/web/features/board";
import "../../../src/web/features/backlog";
import "../../../src/web/features/list";
import "../../../src/web/features/detail";
import { occurrences } from "../../helpers/static/occurrences";
import { sourceModuleText } from "../../helpers/static/sourceModuleText";
import { WEB_SOURCE_DIR } from "../../helpers/static/webSourceDir";
import { shellMarkers } from "../../helpers/static/shellMarkers";

const { DELETED_LEGACY_MODULES } = shellMarkers;

describe("static web shell: legacy removal", () => {
  test("the deleted legacy modules are absent from the source tree and the import graph", () => {
    // Failure mode 1: a module survives on disk and can be re-imported later.
    for (const relative of DELETED_LEGACY_MODULES) {
      expect(existsSync(join(WEB_SOURCE_DIR, relative)), `legacy module still on disk: ${relative}`).toBe(false);
    }

    // Failure mode 2: a deleted module is still declared as an embeddable text
    // asset. the `src/assets-*.d.ts` files are the only place a source module could be
    // re-admitted as a bundled string, so it must name none of them — and must
    // declare nothing beyond the two asset kinds the tree genuinely imports.
    const declarations = ["assets-css.d.ts", "assets-html.d.ts"]
      .map((file) => readFileSync(join(WEB_SOURCE_DIR, "..", file), "utf8"))
      .join("\n");
    const declared = [...declarations.matchAll(/declare module "([^"]+)"/g)].map((match) => match[1]!);
    expect(declared.sort()).toEqual(["*.css", "*.html"]);
    for (const relative of DELETED_LEGACY_MODULES) {
      const basename = relative.split("/").pop()!;
      expect(declarations, `legacy module declared as an asset: ${basename}`).not.toContain(basename);
    }
    // `api.js`, `ui-state.js`, and `public-errors.js` are current shared modules,
    // not legacy ones — but they are ES imports, never text assets, so they must
    // not be declared here either.
    for (const shared of ["api.js", "ui-state.js", "public-errors.js", "views.js"]) {
      expect(declarations, `shared module declared as a text asset: ${shared}`).not.toContain(shared);
    }

    // Every surviving web source module is reachable from the single entrypoint,
    // and no surviving import names a deleted module.
    const sources = sourceModuleText();
    expect(sources.length).toBeGreaterThan(10);
    for (const legacy of ["./legacy-bridge", "../legacy-bridge", "./board", "./list", "./detail", "./app.js", "views.js"]) {
      for (const source of sources) {
        expect(source.text, `${source.path} still imports ${legacy}`).not.toContain(`"${legacy}"`);
      }
    }
    // The registry module is TypeScript now, and nothing imports the old path.
    expect(existsSync(join(WEB_SOURCE_DIR, "views", "views.ts"))).toBe(true);
    expect(existsSync(join(WEB_SOURCE_DIR, "views.js"))).toBe(false);
  });

  test("the shell has no legacy host, lifecycle, route, or navigation bridge", () => {
    const shell = ["shell/AppShell.tsx", "shell/ViewHost.tsx", "shell/types.ts", "shell/safe-error.ts"]
      .map((relative) => ({ path: relative, text: readFileSync(join(WEB_SOURCE_DIR, relative), "utf8") }));
    const all = shell.map((file) => file.text).join("\n");

    // The compatibility type surface and the DOM mount/error bridge are gone.
    for (const symbol of [
      "LegacyView",
      "LegacyLifecycle",
      "LegacyRoute",
      "LegacyViewDefinition",
      "LegacyHost",
      "LegacyLifecycleHandle",
      "setNavigateRenderer",
      "showMountError",
      "errorBanner",
      "replaceChildren",
      "createElement",
    ]) {
      expect(all, `legacy shell symbol survives: ${symbol}`).not.toContain(symbol);
    }
    // The host is component-only: exactly one render path, no `kind` branch.
    const host = shell.find((file) => file.path === "shell/ViewHost.tsx")!;
    expect(host.text).toContain("export function ViewHost");
    expect(host.text).not.toContain('"legacy"');
    expect(host.text).not.toContain("view.kind ===");
    expect(existsSync(join(WEB_SOURCE_DIR, "shell", "LegacyView.tsx"))).toBe(false);
    // And the registry is a null-prototype record of component definitions: a
    // router lookup can never resolve an inherited Object.prototype key.
    expect(readFileSync(join(WEB_SOURCE_DIR, "views", "views.ts"), "utf8")).toContain(
      "Object.create(null)",
    );
  });

  test("the registry holds component definitions only", () => {
    // The production registry, as the shell reads it. Every entry is a component
    // definition with a real renderer — there is no `mount` registrant left and
    // no `kind` other than "component".
    const entries = Object.entries(views);
    expect(entries.map(([name]) => name).sort()).toEqual(["backlog", "board", "detail", "list"]);
    for (const [name, entry] of entries) {
      expect(entry.kind, name).toBe("component");
      expect(typeof entry.component, name).toBe("function");
      expect((entry as { mount?: unknown }).mount, name).toBeUndefined();
      expect(entry.href, name).toStartWith("#/");
      expect(entry.title, name).not.toBe("");
    }
    // The registry has no prototype, so an inherited key is never a view.
    expect(Object.getPrototypeOf(views)).toBeNull();
    for (const inherited of ["constructor", "toString", "hasOwnProperty", "__proto__"]) {
      expect(views[inherited], inherited).toBeUndefined();
    }
  });

  test("exactly one API import path and one SSE owner remain", () => {
    const sources = sourceModuleText();

    // One API client folder, imported through one relative path shape. Nothing
    // else may reach the network on its own, so every specifier below must climb
    // to `src/web/api/<module>` and never name a package or a second client.
    const apiSpecifier = /from "([^"]*\/api\/[A-Za-z]+)"/g;
    const apiImporters = sources.filter((source) => !source.path.startsWith("api/") && /from "[^"]*\/api\/[A-Za-z]+"/.test(source.text));
    const importerPaths = apiImporters.map((source) => source.path);
    // The entry point, the shell's global surfaces, the shared directory, and the
    // views all consume the one client.
    for (const expected of [
      "main.tsx",
      "shell/AppShell.tsx",
      "shell/CommandPalette.tsx",
      "shell/CreateItemDialog.tsx",
      "shell/LabelsDialog.tsx",
      "shell/hooks/useLiveFeed.ts",
      "features/insights/useInsights.ts",
      "lib/directory/refreshDirectory.ts",
    ]) {
      expect(importerPaths, `${expected} should import the API client`).toContain(expected);
    }
    for (const source of apiImporters) {
      const specifiers = [...source.text.matchAll(apiSpecifier)].map((match) => match[1]!);
      expect(specifiers.length, source.path).toBeGreaterThan(0);
      for (const specifier of specifiers) {
        expect(specifier, source.path).toMatch(/^(\.\/|(\.\.\/)+)api\/[A-Za-z]+$/);
      }
    }
    // The current shared modules are expected paths, not deletions.
    for (const shared of ["api", "ui-state", "public-errors"]) {
      expect(existsSync(join(WEB_SOURCE_DIR, shared)), `shared module missing: ${shared}`).toBe(true);
    }

    // One SSE owner: `api/subscribeEvents.ts` owns the transport, the shell's
    // live-feed hook owns the single subscription, and no view opens its own stream.
    const sseCallers = sources.filter((source) => source.text.includes("subscribeEvents("));
    expect(sseCallers.map((source) => source.path).sort()).toEqual(["api/subscribeEvents.ts", "shell/hooks/useLiveFeed.ts"]);
    expect(occurrences(STATIC_ASSETS["/assets/app.js"]!.body, "api/events")).toBe(1);
  });
});
