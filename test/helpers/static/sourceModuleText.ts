import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { WEB_SOURCE_DIR } from "./webSourceDir";

export interface WebSource {
  /** Path relative to `src/web`, so failures name the module, not an absolute path. */
  path: string;
  text: string;
}

/**
 * Every surviving module under `src/web`, as source text.
 *
 * Phase F asserts on the import graph rather than only on served bytes: a deleted
 * module that is still imported by a live one is a build failure in disguise, and
 * a second API client or SSE owner would only show up here. The walk is over
 * TypeScript sources only — the browser bundle is compiled from them, so they are
 * the whole graph.
 */
export function sourceModuleText(): WebSource[] {
  const sources: WebSource[] = [];
  const walk = (dir: string, prefix: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith(".")) continue;
      const relative = prefix === "" ? entry.name : `${prefix}/${entry.name}`;
      const absolute = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(absolute, relative);
      } else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx") || entry.name.endsWith(".js")) {
        sources.push({ path: relative, text: readFileSync(absolute, "utf8") });
      }
    }
  };
  walk(WEB_SOURCE_DIR, "");
  return sources;
}
