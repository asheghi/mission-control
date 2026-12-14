/** A non-negative integer estimate; absent on older servers, so undefined reads as null. */
export function estimateFromValue(value: unknown): number | null | undefined {
  if (value === undefined || value === null) return null;
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : undefined;
}
