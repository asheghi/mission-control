import { localToday } from "./localToday";

/** Whole days from today to `date` (negative = past). */
export function daysUntil(date: string, today: string = localToday()): number {
  const toUtc = (value: string) => {
    const [year, month, day] = value.split("-").map(Number);
    return Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1);
  };
  return Math.round((toUtc(date) - toUtc(today)) / 86_400_000);
}
