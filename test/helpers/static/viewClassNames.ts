import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { WEB_SOURCE_DIR } from "./webSourceDir";

/**
 * The static class names a view's TSX modules render: every token of a literal
 * `class="…"` attribute and every string argument of a `cn(…)` call. Dynamic
 * names built from data are out of reach on purpose — this is the set a
 * reviewer can see in the source.
 */
export function viewClassNames(featureDir: string): Set<string> {
  const names = new Set<string>();
  const dir = join(WEB_SOURCE_DIR, featureDir);
  // Views are split into subfolders (components/, hooks/, ...), so walk them all.
  for (const file of readdirSync(dir, { recursive: true, encoding: "utf8" })) {
    if (!file.endsWith(".tsx")) continue;
    const text = readFileSync(join(dir, file), "utf8");
    for (const match of text.matchAll(/\bclass(?:Name)?="([^"]*)"/g)) {
      for (const name of match[1]!.split(/\s+/)) if (name !== "") names.add(name);
    }
    for (const call of text.matchAll(/\bcn\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g)) {
      for (const literal of call[1]!.matchAll(/"([^"]*)"/g)) {
        for (const name of literal[1]!.split(/\s+/)) if (/^[a-z][a-z0-9-]*$/.test(name)) names.add(name);
      }
    }
  }
  return names;
}
