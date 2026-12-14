import type { Database } from "bun:sqlite";
import type { Clock, Priority, WorkItemType } from "../../domain/types";
import type {
  CommentDto,
  HistoryEntryDto,
  ItemDto,
  ItemRelationshipDto,
  LabelDto,
  MyWorkItemDto,
} from "../dto/types";
import type { EventPublisher } from "../events";

/** What every service operation needs; the class owns one and passes it down. */
export interface ServiceContext {
  readonly db: Database;
  readonly clock: Clock;
  // Optional publisher; transports wire a broker to fan events out to SSE.
  readonly events: EventPublisher | undefined;
  /** Attempt queued blob deletions; never throws. */
  readonly drainBlobDeletions: () => Promise<{ deleted: number; failed: number }>;
}

export interface BulkUpdateResult {
  readonly updated: readonly { readonly id: number; readonly changedFields: readonly string[] }[];
}

export interface InsightsDto {
  readonly today: string;
  readonly totals: {
    readonly total: number;
    readonly open: number;
    readonly todo: number;
    readonly doing: number;
    readonly blocked: number;
    readonly done: number;
    readonly openPoints: number;
    readonly donePoints: number;
    readonly unassignedOpen: number;
    readonly overdue: number;
    readonly dueThisWeek: number;
  };
  readonly byType: readonly { readonly type: WorkItemType; readonly open: number; readonly done: number }[];
  readonly byPriority: readonly { readonly priority: Priority; readonly open: number }[];
  readonly byAssignee: readonly {
    readonly assignee: { readonly id: number; readonly name: string; readonly kind: "human" | "agent" } | null;
    readonly todo: number;
    readonly doing: number;
    readonly blocked: number;
    readonly points: number;
  }[];
  readonly byLabel: readonly { readonly label: LabelDto; readonly open: number }[];
  /** Oldest week first; `weekStart` is the Monday (UTC) that opens the week. */
  readonly throughput: readonly { readonly weekStart: string; readonly created: number; readonly closed: number }[];
  readonly overdueItems: readonly ItemDto[];
  readonly dueSoonItems: readonly ItemDto[];
  readonly activity: readonly (HistoryEntryDto & { readonly itemTitle: string })[];
}

export interface ItemDetailDto {
  readonly item: ItemDto;
  readonly parent: ItemDto | null;
  /** Direct children. Renamed from the former `subtasks`, which was wrong for
   *  a model where any type may parent any other type. */
  readonly children: readonly ItemDto[];
  readonly related: readonly ItemRelationshipDto[];
  readonly predecessors: readonly ItemRelationshipDto[];
  readonly successors: readonly ItemRelationshipDto[];
  readonly duplicates: readonly ItemRelationshipDto[];
  readonly duplicateOf: ItemRelationshipDto | null;
  readonly comments: readonly CommentDto[];
  readonly history: readonly HistoryEntryDto[];
}

export type UpdateItemResult = ItemDetailDto & { readonly changedFields: readonly string[] };

/** Result of a backlog reorder: the moved item and both affected scopes. */
export interface ReorderItemResult {
  readonly item: ItemDto;
  readonly itemId: number;
  readonly parentId: number | null;
  readonly backlogPosition: number;
  readonly changedFields: readonly string[];
  /** The moved item's new scope, already re-sorted. */
  readonly siblings: readonly ItemDto[];
  /** The previous scope when the move crossed levels; empty otherwise. */
  readonly previousSiblings: readonly ItemDto[];
}

export interface ItemListResult {
  readonly items: readonly ItemDto[];
  readonly nextCursor: string | null;
}

export interface MyWorkResult {
  readonly items: readonly MyWorkItemDto[];
  readonly nextCursor: string | null;
}

/** What `createItemTree` wrote, in creation (depth-first) order. */
export interface CreateItemTreeResult {
  readonly rootIds: readonly number[];
  readonly items: readonly { readonly id: number; readonly parentId: number | null; readonly title: string }[];
}

/** The compose prompt template as the board uses it, plus what it overrides. */
export interface ComposeTemplateDto {
  readonly instructions: string;
  readonly bodyFormat: string;
  readonly defaults: { readonly instructions: string; readonly bodyFormat: string };
  readonly customized: { readonly instructions: boolean; readonly bodyFormat: boolean };
  readonly updatedAt: string | null;
  readonly updatedBy: { readonly id: number; readonly name: string } | null;
}
