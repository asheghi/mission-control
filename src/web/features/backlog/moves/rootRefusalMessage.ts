import { WORK_ITEM_TYPE_LABELS } from "../../../../domain/types/WORK_ITEM_TYPE_LABELS";
import type { BacklogItem } from "../types";

/** Why a top-level drop of this item is refused, for the live region. */
export function rootRefusalMessage(item: BacklogItem): string {
  return `${WORK_ITEM_TYPE_LABELS[item.type]} #${item.id} \u201C${item.title}\u201D is a Task, so it needs a parent and cannot be moved to the top level.`;
}
