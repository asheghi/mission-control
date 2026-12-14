/** Marker strings, matched literally rather than as regular expressions. */
export function contains(haystack: string, needle: string): boolean {
  return haystack.includes(needle);
}
