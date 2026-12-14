import type { WorkItemType } from "../../../domain/types";

/** Work-item types that may be created, in their canonical order. */
export const WORK_ITEM_TYPES: readonly WorkItemType[] = ["feature", "user_story", "bug", "task"];
