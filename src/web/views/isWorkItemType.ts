import { WORK_ITEM_TYPES } from "../../domain/types/WORK_ITEM_TYPES";
import type { WorkItemType } from "../../domain/types";

/**
 * Whether `value` is one of the four work-item types the domain accepts.
 *
 * Exported so a filter control validates against the same list the parsers use
 * rather than repeating the literals: a stale or hand-written value must never
 * reach a request the API would reject.
 */
export function isWorkItemType(value: unknown): value is WorkItemType {
  return typeof value === "string" && (WORK_ITEM_TYPES as readonly string[]).includes(value);
}
