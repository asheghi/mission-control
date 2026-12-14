import { addDays } from "./addDays";

/** The Monday that opens the ISO week containing `date`. */
export function mondayOf(date: string): string {
  const value = new Date(`${date}T00:00:00Z`);
  const offset = (value.getUTCDay() + 6) % 7;
  return addDays(date, -offset);
}
