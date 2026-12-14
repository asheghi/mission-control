// Pure logic behind the Insights dashboard: response validation, chart
// scaling, percentage maths, and the activity-feed sentences. No DOM, no
// fetch, no clock — every function in data/ is deterministic so it can be unit
// tested directly (test/unit/web/insights-*.test.ts).
import type { Priority, WorkItemType, WorkStatus } from "../../../../domain/types";
import type { LabelSummary, WorkItem } from "../../../lib/types";

export interface InsightsAssignee {
  readonly id: number;
  readonly name: string;
  readonly kind: "human" | "agent";
}

export interface ActivityEntry {
  readonly id: number;
  readonly itemId: number;
  readonly actorId: number;
  readonly actorName: string;
  readonly field: string;
  readonly oldValue: string | null;
  readonly newValue: string | null;
  readonly createdAt: string;
  readonly itemTitle: string;
}

/** Mirrors `InsightsDto` in src/app/workboard.ts. */
export interface Insights {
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
    readonly assignee: InsightsAssignee | null;
    readonly todo: number;
    readonly doing: number;
    readonly blocked: number;
    readonly points: number;
  }[];
  readonly byLabel: readonly { readonly label: LabelSummary; readonly open: number }[];
  readonly throughput: readonly { readonly weekStart: string; readonly created: number; readonly closed: number }[];
  readonly overdueItems: readonly WorkItem[];
  readonly dueSoonItems: readonly WorkItem[];
  readonly activity: readonly ActivityEntry[];
}

export interface ThroughputSummary {
  readonly created: number;
  readonly closed: number;
  /** Closed minus created over the window: positive means the backlog shrank. */
  readonly net: number;
  readonly scale: { readonly top: number; readonly ticks: readonly number[] };
}

export interface WorkloadRow {
  readonly key: string;
  readonly name: string;
  readonly kind: "human" | "agent" | null;
  readonly color: string | undefined;
  readonly href: string;
  readonly todo: number;
  readonly doing: number;
  readonly blocked: number;
  readonly open: number;
  readonly points: number;
}

/**
 * One activity entry as a sentence in three parts, rendered as
 * `<actor> <action> <#id title link> <detail>`:
 * "claude moved #12 Fix login to Done".
 */
export interface ActivitySentence {
  readonly action: string;
  readonly detail: string | null;
  /** A one-word category the view can map to an icon. */
  readonly kind: "created" | "status" | "assignee" | "edit" | "date" | "label" | "link" | "move" | "other";
  /** For status changes: the new status, so the view can show its glyph. */
  readonly status?: WorkStatus;
}
