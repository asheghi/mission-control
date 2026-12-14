import type { BoardItem } from "../types";
import type { BoardFilters } from "./types";

/** Keep the cards that match every active filter. Search matches title words or `#id`. */
export function filterBoardItems(items: readonly BoardItem[], filters: BoardFilters, meId: number | null): readonly BoardItem[] {
  const query = filters.query.trim().toLowerCase();
  const idQuery = /^#?(\d+)$/.exec(query)?.[1];
  return items.filter((item) => {
    if (query !== "" && !item.title.toLowerCase().includes(query) && (idQuery === undefined || String(item.id) !== idQuery)) return false;
    if (filters.type !== "any" && item.type !== filters.type) return false;
    if (filters.label !== "any" && !item.labels.some((label) => label.id === filters.label)) return false;
    switch (filters.assignee) {
      case "any":
        return true;
      case "none":
        return item.assignee === null;
      case "me":
        return meId !== null && item.assignee?.id === meId;
      default:
        return item.assignee?.id === filters.assignee;
    }
  });
}
