import { daysUntil } from "./daysUntil";
import { localToday } from "./localToday";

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
