export function lookup(map: Readonly<Record<string, string>>, value: string | null): string | null {
  if (value === null) return null;
  return map[value] ?? value;
}
