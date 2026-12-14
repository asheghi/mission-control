import type { WorkItemType } from "../../../domain/types";
import type { IconName } from "../icons/Icon";

export const TYPE_ICONS: Readonly<Record<WorkItemType, IconName>> = {
  feature: "sparkles",
  user_story: "story",
  bug: "bug",
  task: "task",
};
