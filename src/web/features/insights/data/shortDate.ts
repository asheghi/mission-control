import { MONTH_NAMES } from "./MONTH_NAMES";
import { parseDate } from "./parseDate";

/** "2026-11-03" → "Nov 3"; with a different `currentYear` → "Nov 3, 2025". */
export function shortDate(date: string, currentYear?: number): string {
  const parsed = parseDate(date);
  if (parsed === null) return date;
  const base = `${MONTH_NAMES[parsed.month - 1] ?? "?"} ${parsed.day}`;
  return currentYear !== undefined && currentYear !== parsed.year ? `${base}, ${parsed.year}` : base;
}
