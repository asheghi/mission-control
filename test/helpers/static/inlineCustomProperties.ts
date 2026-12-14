import { sourceModuleText } from "./sourceModuleText";

/**
 * Custom properties a view sets on an element itself (`style="--x:…"` or
 * `style={{ "--x": … }}`), which its stylesheet rule then consumes. These are
 * defined at runtime, per element, rather than by the token layer.
 */
export function inlineCustomProperties(): Set<string> {
  const inline = new Set<string>();
  for (const source of sourceModuleText()) {
    if (!source.path.endsWith(".tsx")) continue;
    for (const match of source.text.matchAll(/(--[a-z0-9-]+)["']?\s*:/g)) inline.add(match[1]!);
  }
  return inline;
}
