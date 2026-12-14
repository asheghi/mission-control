/** Render any test input as a failure-message label without `[object Object]`. */
export function describeValue(value: unknown): string {
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "number" || typeof value === "boolean" || typeof value === "bigint" || value === null || value === undefined) {
    return String(value);
  }
  return JSON.stringify(value);
}
