import type { ListColumn } from "./types";

/**
 * The table's optional columns, in display order. The checkbox and Title are
 * always shown; Title sorts by title and sits between ID and Type.
 */
export const LIST_COLUMNS: readonly ListColumn[] = [
  { id: "id", label: "ID", sort: "id", firstDescending: true },
  { id: "type", label: "Type", sort: "type", hiddenByDefault: true },
  { id: "labels", label: "Labels" },
  { id: "status", label: "Status", sort: "status" },
  { id: "priority", label: "Priority", sort: "priority" },
  { id: "assignee", label: "Assignee", sort: "assignee" },
  { id: "due", label: "Due", sort: "due" },
  { id: "estimate", label: "Estimate", sort: "estimate", firstDescending: true },
  { id: "created", label: "Created", sort: "created", firstDescending: true, hiddenByDefault: true },
  { id: "updated", label: "Updated", sort: "updated", firstDescending: true },
];
