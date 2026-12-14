import { DUE_DATE_PATTERN } from "./DUE_DATE_PATTERN";

/** A YYYY-MM-DD calendar day; absent on older servers, so undefined reads as null. */
export function dueDateFromValue(value: unknown): string | null | undefined {
  if (value === undefined || value === null) return null;
  return typeof value === "string" && DUE_DATE_PATTERN.test(value) ? value : undefined;
}
