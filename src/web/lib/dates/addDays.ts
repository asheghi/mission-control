import { localToday } from "./localToday";

export function addDays(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const value = new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1);
  value.setDate(value.getDate() + days);
  return localToday(value);
}
