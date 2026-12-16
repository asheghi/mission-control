import type { ItemSort } from "../../../domain/sort/types";

/**
 * The SQL expression an item list is ordered by. It never yields NULL: an
 * item with no due date, estimate, or assignee gets a sentinel that sorts it
 * last in either direction, so one keyset comparison pages it correctly.
 */
export function itemSortExpression(sort: ItemSort): string {
  const last = (expression: string, ascendingSentinel: string, descendingSentinel: string): string =>
    `COALESCE(${expression}, ${sort.descending ? descendingSentinel : ascendingSentinel})`;
  switch (sort.field) {
    case "updated": return "items.updated_at";
    case "created": return "items.created_at";
    case "due": return last("items.due_date", "'~'", "''");
    case "priority": return "items.priority";
    case "title": return "LOWER(items.title)";
    case "status":
      return "(CASE items.status WHEN 'todo' THEN 0 WHEN 'doing' THEN 1 WHEN 'blocked' THEN 2 ELSE 3 END)";
    case "type":
      return "(CASE items.work_item_type WHEN 'feature' THEN 0 WHEN 'user_story' THEN 1 WHEN 'bug' THEN 2 ELSE 3 END)";
    case "estimate": return last("items.estimate", "1000000", "-1");
    case "assignee": return last("LOWER(p.name)", "'~'", "''");
    case "id": return "items.id";
  }
}
