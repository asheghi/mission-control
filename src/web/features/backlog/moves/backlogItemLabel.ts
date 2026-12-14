import { WORK_ITEM_TYPE_LABELS } from "../../../../domain/types/WORK_ITEM_TYPE_LABELS";
import type { BacklogItem } from "../types";

export function backlogItemLabel(item: BacklogItem): string {
  return `${WORK_ITEM_TYPE_LABELS[item.type]} #${item.id} \u201C${item.title}\u201D`;
}
