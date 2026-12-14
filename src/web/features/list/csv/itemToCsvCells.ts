import type { TableItem } from "../types";

export function itemToCsvCells(item: TableItem): (string | number | null)[] {
  return [
    item.id,
    item.title,
    item.type,
    item.status,
    `P${item.priority}`,
    item.assignee?.name ?? null,
    item.labels.map((label) => label.name).join("; "),
    item.dueDate,
    item.estimate,
    item.createdAt,
    item.updatedAt,
    item.closedAt,
  ];
}
