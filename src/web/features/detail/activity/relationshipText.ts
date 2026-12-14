export function relationshipText(raw: string | null): { name: string; itemId: number } | null {
  if (raw === null) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed === null || typeof parsed !== "object") return null;
    const { name, itemId } = parsed as { name?: unknown; itemId?: unknown };
    if (typeof name !== "string" || typeof itemId !== "number" || !Number.isSafeInteger(itemId)) return null;
    return { name, itemId };
  } catch {
    return null;
  }
}
