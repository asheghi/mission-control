/** Compare two hashes on their path only, ignoring "#" and any query string. */
export function sameHashPath(a: unknown, b: unknown): boolean {
  const left = typeof a === "string" ? a : "";
  const right = typeof b === "string" ? b : "";
  const strip = (value: string): string => value.replace(/^#/, "").split("?")[0] ?? "";
  return right !== "" && strip(left) === strip(right);
}
