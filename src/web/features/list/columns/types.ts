import type { ItemSortField } from "../../../../domain/sort/types";

export type ListColumnId =
  | "id" | "type" | "status" | "priority" | "assignee" | "labels" | "due" | "estimate" | "created" | "updated";

export interface ListColumn {
  readonly id: ListColumnId;
  readonly label: string;
  /** The server sort this column's header toggles; absent for unsortable columns. */
  readonly sort?: ItemSortField;
  /** The direction the first click sorts in. */
  readonly firstDescending?: boolean;
  readonly hiddenByDefault?: boolean;
}

export interface ColumnVisibility {
  readonly visible: ReadonlySet<ListColumnId>;
  readonly toggle: (id: ListColumnId) => void;
  readonly reset: () => void;
}
