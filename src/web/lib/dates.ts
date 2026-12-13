// Calendar-date helpers. Due dates are YYYY-MM-DD calendar days, so every
// comparison here is on the user's *local* date, never on UTC instants.

export function localToday(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDays(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const value = new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1);
  value.setDate(value.getDate() + days);
  return localToday(value);
}

/** Whole days from today to `date` (negative = past). */
export function daysUntil(date: string, today: string = localToday()): number {
  const toUtc = (value: string) => {
    const [year, month, day] = value.split("-").map(Number);
    return Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1);
  };
  return Math.round((toUtc(date) - toUtc(today)) / 86_400_000);
}

export type DueState = "overdue" | "today" | "soon" | "later";

export function dueState(date: string, today: string = localToday()): DueState {
  const days = daysUntil(date, today);
  if (days < 0) return "overdue";
  if (days === 0) return "today";
  if (days <= 7) return "soon";
  return "later";
}

const SHORT = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
const SHORT_WITH_YEAR = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" });

export function formatDueDate(date: string, today: string = localToday()): string {
  const days = daysUntil(date, today);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "Yesterday";
  const [year, month, day] = date.split("-").map(Number);
  const value = new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1);
  return (year === new Date().getFullYear() ? SHORT : SHORT_WITH_YEAR).format(value);
}

const RELATIVE = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });

/** "3 minutes ago", "yesterday", … for an ISO instant. */
export function relativeTime(instant: string, now: number = Date.now()): string {
  const seconds = Math.round((Date.parse(instant) - now) / 1000);
  const abs = Math.abs(seconds);
  if (abs < 45) return "just now";
  if (abs < 3600) return RELATIVE.format(Math.round(seconds / 60), "minute");
  if (abs < 86_400) return RELATIVE.format(Math.round(seconds / 3600), "hour");
  if (abs < 86_400 * 30) return RELATIVE.format(Math.round(seconds / 86_400), "day");
  if (abs < 86_400 * 365) return RELATIVE.format(Math.round(seconds / (86_400 * 30)), "month");
  return RELATIVE.format(Math.round(seconds / (86_400 * 365)), "year");
}

export function absoluteTime(instant: string): string {
  return new Date(instant).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}
