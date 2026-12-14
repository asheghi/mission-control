import { WORK_ITEM_TYPE_LABELS } from "../../domain/types/WORK_ITEM_TYPE_LABELS";
import { isWorkItemType } from "./isWorkItemType";
import { WORK_ITEM_TYPE_MARKS } from "./workItemTypeMarks";

/** Presentation facts for a work-item type chip. */
export interface WorkItemTypeBadge {
  readonly label: string;
  readonly mark: string;
  readonly className: string;
  readonly known: boolean;
}

/**
 * Presentation facts for a work-item type chip, shared by every view that
 * renders one (the board card and the list row today), so the same type never
 * reads differently in two places.
 *
 * The class suffix comes from the validated type and never from the input
 * string, so a hostile payload cannot contribute to a class name. An
 * unrecognised value degrades to "Unknown" with no type colour instead of
 * rendering as a blank chip.
 */
export function workItemTypeBadge(type: unknown): WorkItemTypeBadge {
  if (isWorkItemType(type)) {
    return {
      label: WORK_ITEM_TYPE_LABELS[type],
      mark: WORK_ITEM_TYPE_MARKS[type],
      className: `chip type-chip type-${type}`,
      known: true,
    };
  }
  return { label: "Unknown", mark: "?", className: "chip type-chip type-unknown", known: false };
}
