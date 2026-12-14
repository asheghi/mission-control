import type { ParticipantKind, Priority, WorkItemType, WorkStatus } from "../../../domain/types";

export interface ListFilters {
  status: string;
  type: string;
  assignee: string;
  label: string;
  q: string;
  /** "" or "overdue" (unfinished work due before today). */
  due: string;
}

export interface ListLabel {
  readonly id: number;
  readonly name: string;
}

export interface ListParticipant {
  readonly id: number;
  readonly name: string;
  readonly kind: ParticipantKind;
}

export type ListAssignee = ListParticipant;

/** The validated DTO subset consumed by the list UI. */
export interface ListItem {
  readonly id: number;
  readonly title: string;
  readonly status: WorkStatus;
  readonly type: WorkItemType;
  readonly backlogPosition: number;
  readonly priority: Priority;
  readonly assignee: ListAssignee | null;
  readonly labels: readonly ListLabel[];
}

/** A list row plus the planning and timestamp fields the table shows. */
export interface TableItem extends ListItem {
  readonly dueDate: string | null;
  readonly estimate: number | null;
  readonly createdAt: string | null;
  readonly updatedAt: string | null;
  readonly closedAt: string | null;
}

/** A partial update of one row, applied optimistically. */
export type RowPatch = Partial<Pick<TableItem, "status" | "priority" | "type" | "assignee" | "dueDate" | "estimate" | "labels">>;

/** The bulk endpoint's patch (POST /api/items/bulk). */
export interface BulkPatch {
  status?: WorkStatus;
  priority?: Priority;
  assigneeId?: number | null;
  type?: WorkItemType;
  dueDate?: string | null;
  estimate?: number | null;
  addLabels?: string[];
  removeLabels?: string[];
}

export interface ListViewProps {
  params: Record<string, unknown>;
  refreshGeneration: number;
  onAuthenticationFailure: () => void;
}

export interface ListState {
  readonly items: readonly TableItem[];
  readonly participants: readonly ListParticipant[];
  readonly labels: readonly ListLabel[];
  readonly filters: ListFilters;
  readonly selected: ReadonlySet<number>;
  readonly nextCursor: string | null;
  readonly canLoadMore: boolean;
  readonly loading: boolean;
  readonly loadingMore: boolean;
  readonly bulkBusy: boolean;
  readonly exporting: boolean;
  readonly error: string;
  readonly notice: string;
  readonly setFilter: (key: keyof ListFilters, value: string) => void;
  readonly setSearchDraft: (value: string) => void;
  readonly searchDraft: string;
  readonly clearFilters: () => void;
  readonly toggleSelected: (id: number, checked: boolean) => void;
  readonly toggleAll: (checked: boolean) => void;
  readonly clearSelection: () => void;
  readonly updateRow: (id: number, patch: RowPatch, wire: Record<string, unknown>) => void;
  readonly bulkApply: (patch: BulkPatch, description: string) => void;
  readonly exportCsv: () => void;
  readonly loadMore: () => void;
  readonly retry: () => void;
}

export interface ListPage {
  readonly items: readonly ListItem[];
  readonly nextCursor: string | null;
}

export interface PlanningFields {
  readonly dueDate: string | null;
  readonly estimate: number | null;
  readonly createdAt: string | null;
  readonly updatedAt: string | null;
  readonly closedAt: string | null;
}

export interface TablePage {
  readonly items: readonly TableItem[];
  readonly nextCursor: string | null;
}
