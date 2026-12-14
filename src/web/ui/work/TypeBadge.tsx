import type { WorkItemType } from "../../../domain/types";
import { WORK_ITEM_TYPE_LABELS } from "../../../domain/types/WORK_ITEM_TYPE_LABELS";
import { Icon } from "../icons/Icon";
import { cn } from "../primitives/cn";
import { TYPE_ICONS } from "./typeIcons";

export function TypeBadge({ type }: { type: WorkItemType }) {
  return (
    <span class={cn("type-badge", `type-${type}`)}>
      <Icon name={TYPE_ICONS[type]} size={12} />
      {WORK_ITEM_TYPE_LABELS[type]}
    </span>
  );
}
