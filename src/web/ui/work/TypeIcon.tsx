import type { WorkItemType } from "../../../domain/types";
import { WORK_ITEM_TYPE_LABELS } from "../../../domain/types/WORK_ITEM_TYPE_LABELS";
import { Icon } from "../icons/Icon";
import { TYPE_ICONS } from "./typeIcons";

export function TypeIcon({ type, size = 14 }: { type: WorkItemType; size?: number }) {
  return (
    <span class={`type-icon type-${type}`} title={WORK_ITEM_TYPE_LABELS[type]}>
      <Icon name={TYPE_ICONS[type]} size={size} />
    </span>
  );
}
