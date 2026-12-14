import type { WorkItemType } from "../../../domain/types";
import { WORK_ITEM_TYPES } from "./WORK_ITEM_TYPES";

export function isWorkItemType(value: string): value is WorkItemType {
  return (WORK_ITEM_TYPES as readonly string[]).includes(value);
}
