export function deterministicLabelColor(name: string, palette: readonly string[]): string {
  if (palette.length === 0) return "#3B82F6";
  let hash = 2166136261;
  for (let index = 0; index < name.length; index += 1) {
    hash ^= name.charCodeAt(index);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return palette[hash % palette.length] ?? palette[0] ?? "#3B82F6";
}
