import type { ItemSort } from "../../domain/sort/types";
import type { Priority, WorkItemType, WorkStatus } from "../../domain/types";

export type SqlValue = string | number | bigint | boolean | null;

export interface ItemRow {
  readonly id: number;
  readonly title: string;
  readonly body: string;
  readonly status: WorkStatus;
  readonly priority: Priority;
  readonly assignee_id: number | null;
  readonly created_by: number;
  readonly created_at: string;
  readonly updated_at: string;
  readonly closed_at: string | null;
  readonly parent_id: number | null;
  readonly work_item_type: WorkItemType;
  readonly backlog_position: number;
  readonly due_date: string | null;
  readonly estimate: number | null;
}

/** Item row joined with assignee identity and comment count. */
export interface ItemJoinedRow extends ItemRow {
  readonly assignee_name: string | null;
  readonly assignee_kind: "human" | "agent" | null;
  readonly comment_count: number;
}

export interface ItemListFilter {
  readonly statusIn?: readonly WorkStatus[];
  readonly typeIn?: readonly WorkItemType[];
  readonly priorityIn?: readonly Priority[];
  readonly assigneeId?: number;
  readonly unassigned?: boolean;
  readonly labelId?: number;
  readonly q?: string;
  /** Unfinished items whose due date is strictly before this date. */
  readonly dueBefore?: string;
  /** Inclusive due-date bounds (YYYY-MM-DD), any status. */
  readonly dueFrom?: string;
  readonly dueTo?: string;
  readonly hasDueDate?: boolean;
  /** Half-open instant bounds: `after` inclusive, `before` exclusive. */
  readonly createdAfter?: string;
  readonly createdBefore?: string;
  readonly updatedAfter?: string;
  readonly updatedBefore?: string;
  readonly sort?: ItemSort;
  readonly parentId?: number | null;
  /** Inclusive lower/upper bounds on the sibling backlog position. */
  readonly minBacklogPosition?: number;
  readonly maxBacklogPosition?: number;
  /**
   * Orders by (parent_id, backlog_position, id) instead of recency. Backlog
   * order is positional, so a cursor would silently drop siblings when
   * positions change between pages.
   */
  readonly order?: "recent" | "backlog";
  readonly limit: number;
  readonly cursor?: string | null;
}

export interface MyWorkFilter {
  readonly status?: WorkStatus;
  readonly limit: number;
  readonly cursor?: string | null;
}

export interface MyWorkRow extends ItemJoinedRow {
  readonly assigned: 0 | 1;
  readonly mentioned: 0 | 1;
}

export interface ItemColumnChanges {
  title?: string;
  body?: string;
  status?: WorkStatus;
  priority?: Priority;
  // Key presence means "set", including null to unassign.
  assigneeId?: number | null;
  closedAt?: string | null;
  parentId?: number | null;
  workItemType?: WorkItemType;
  backlogPosition?: number;
  // Key presence means "set", including null to clear.
  dueDate?: string | null;
  estimate?: number | null;
}

// ------------------------------------------------------------ ordered backlog

export interface BacklogQuery {
  /**
   * Restricts the result to one parent scope. Omit for every unfinished item
   * regardless of parent — the query never paginates and never caps.
   */
  readonly parentId?: number | null;
}

export interface AppendToBacklogInput {
  readonly parentId: number | null;
  /** Omit to use the end of the sibling list. */
  readonly backlogPosition?: number;
}

export interface MoveItemInput {
  readonly itemId: number;
  /** Destination parent scope; null means top level. */
  readonly parentId: number | null;
  /** Insert immediately before this sibling; omit to append to the end. */
  readonly beforeId?: number | null;
}

export interface MoveItemResult {
  readonly itemId: number;
  readonly parentId: number | null;
  readonly backlogPosition: number;
}
