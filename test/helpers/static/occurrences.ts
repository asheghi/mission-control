/** Total occurrences of a literal marker in a bundle. */
export function occurrences(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}
