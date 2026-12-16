/**
 * Fields a work-item list can be sorted by. A sort is written `<field>` for
 * ascending or `-<field>` for descending (`-updated` is the default).
 * Items without a due date, estimate, or assignee sort last either way.
 */
export const ITEM_SORT_FIELDS = [
  "updated", "created", "due", "priority", "title", "status", "type", "estimate", "assignee", "id",
] as const;
