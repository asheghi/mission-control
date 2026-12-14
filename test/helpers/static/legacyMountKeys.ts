/**
 * A legacy view definition's `mount:` property key, as the minifier writes it
 * (`{...,mount:fn}`). A bare substring search is not enough: Preact's hooks
 * module destructures its own `options.unmount` hook (`{...,unmount:ps,...}`),
 * which contains `mount:` but is a third-party lifecycle hook, not a view
 * definition. Only a key that *starts* at `mount` is a legacy mount.
 */
export function legacyMountKeys(js: string): string[] {
  return [...js.matchAll(/(?<![\w$])mount:/g)].map((match) => match[0]);
}
