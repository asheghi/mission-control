import { DAY_FORMAT } from "./DAY_FORMAT";

/**
 * A YYYY-MM-DD calendar day for a history line. Read as a UTC midnight and
 * formatted in UTC, so the printed day never shifts with the reader's zone;
 * relative words ("Tomorrow") are wrong for past events and are not used.
 */
export function formatCalendarDay(date: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (match === null) return date;
  const value = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return Number.isNaN(value.getTime()) ? date : DAY_FORMAT.format(value);
}
