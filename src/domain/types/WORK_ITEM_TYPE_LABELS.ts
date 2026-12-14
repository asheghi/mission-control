import type { WorkItemType } from "../types";

/** Human-readable labels for work-item types, used by UI presentation. */
export const WORK_ITEM_TYPE_LABELS: Readonly<Record<WorkItemType, string>> = {
  feature: "Feature",
  user_story: "User Story",
  bug: "Bug",
  task: "Task",
};
