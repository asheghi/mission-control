import { daysUntil } from "./daysUntil";
import { localToday } from "./localToday";

export type DueState = "overdue" | "today" | "soon" | "later";

export function dueState(date: string, today: string = localToday()): DueState {
  const days = daysUntil(date, today);
  if (days < 0) return "overdue";
  if (days === 0) return "today";
  if (days <= 7) return "soon";
  return "later";
}
