// The registry's imperative `mount:` key, matched only where a key starts:
// Preact's own hooks destructure an `unmount:` lifecycle key, which is not it.
export function legacyMountKeys(js: string): string[] {
  return [...js.matchAll(/(?<![\w$])mount:/g)].map((match) => match[0]);
}
