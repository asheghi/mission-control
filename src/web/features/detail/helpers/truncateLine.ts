/** Clip one line to `max` characters, marking the cut with an ellipsis. */
export function truncateLine(line: string | null | undefined, max: number): string {
  const value = (line ?? "");
  if (value.length <= max) return value;
  return `${value.slice(0, max)}…`;
}
