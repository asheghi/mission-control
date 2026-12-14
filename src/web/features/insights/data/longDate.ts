import { MONTH_NAMES } from "./MONTH_NAMES";
import { parseDate } from "./parseDate";

/** "2026-12-13" → "Sun, Dec 13, 2026" (calendar date, no timezone shift). */
export function longDate(date: string): string {
  const parsed = parseDate(date);
  if (parsed === null) return date;
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day)).getUTCDay()];
  return `${weekday}, ${MONTH_NAMES[parsed.month - 1]} ${parsed.day}, ${parsed.year}`;
}
