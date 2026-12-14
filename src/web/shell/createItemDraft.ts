import type { Priority, WorkItemType, WorkStatus } from "../../domain/types";

export interface Draft {
  title: string;
  body: string;
  type: WorkItemType;
  status: WorkStatus;
  priority: Priority;
  assigneeId: number | null;
  labels: string[];
  dueDate: string | null;
  estimate: number | null;
  parentId: number | null;
}

