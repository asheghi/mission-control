import type { MineRow } from "../types";

/**
 * Inbox order inside one group: overdue work first, then by priority (P0
 * first), then the nearest due date, then the most recently touched.
 */
export function compareMineRows(a: MineRow, b: MineRow, today: string): number {
  const overdue = (row: MineRow): number => row.item.status !== "done" && row.item.dueDate !== null && row.item.dueDate < today ? 0 : 1;
  const byOverdue = overdue(a) - overdue(b);
  if (byOverdue !== 0) return byOverdue;
  if (a.item.status === "done" && b.item.status === "done") {
    return (b.item.closedAt ?? b.item.updatedAt ?? "").localeCompare(a.item.closedAt ?? a.item.updatedAt ?? "");
  }
  const byPriority = a.item.priority - b.item.priority;
  if (byPriority !== 0) return byPriority;
  const dueA = a.item.dueDate ?? "9999-99-99";
  const dueB = b.item.dueDate ?? "9999-99-99";
  if (dueA !== dueB) return dueA < dueB ? -1 : 1;
  const byUpdated = (b.item.updatedAt ?? "").localeCompare(a.item.updatedAt ?? "");
  return byUpdated !== 0 ? byUpdated : b.item.id - a.item.id;
}
