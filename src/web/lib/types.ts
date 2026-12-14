// Wire shapes the redesigned UI reads. They mirror src/app/dto/types.ts; kept as
// plain interfaces so the browser bundle never imports server modules.
import type { Priority, WorkItemType, WorkStatus } from "../../domain/types";

export interface Participant {
  readonly id: number;
  readonly name: string;
  readonly kind: "human" | "agent";
  readonly avatarColor: string;
}

export interface LabelSummary {
  readonly id: number;
  readonly name: string;
  readonly color: string;
}

export interface WorkItem {
  readonly id: number;
  readonly title: string;
  readonly body: string;
  readonly status: WorkStatus;
  readonly priority: Priority;
  readonly type: WorkItemType;
  readonly assignee: { readonly id: number; readonly name: string; readonly kind: "human" | "agent" } | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly closedAt: string | null;
  readonly parentId: number | null;
  readonly backlogPosition: number;
  readonly labels: readonly LabelSummary[];
  readonly commentCount: number;
  readonly dueDate: string | null;
  readonly estimate: number | null;
}
