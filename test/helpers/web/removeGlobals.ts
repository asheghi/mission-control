/** Delete browser globals a test installed on `globalThis`. */
export function removeGlobals(...names: string[]): void {
  for (const name of names) Reflect.deleteProperty(globalThis, name);
}
