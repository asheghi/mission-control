import type { Priority, WorkItemType, WorkStatus } from "../../../domain/types";

export interface CreateItemDefaults {
  readonly parentId?: number;
  readonly type?: WorkItemType;
  readonly status?: WorkStatus;
  readonly priority?: Priority;
  readonly assigneeId?: number;
}
