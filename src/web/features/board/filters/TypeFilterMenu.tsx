import { WORK_ITEM_TYPE_LABELS } from "../../../../domain/types/WORK_ITEM_TYPE_LABELS";
import type { WorkItemType } from "../../../../domain/types";
import { Icon } from "../../../ui/icons/Icon";
import { TYPE_ORDER } from "../../../ui/work/typeOrder";
import { TypeIcon } from "../../../ui/work/TypeIcon";
import { FilterMenu } from "./FilterMenu";

export function TypeFilterMenu({ value, onChange }: { value: WorkItemType | "any"; onChange: (value: WorkItemType | "any") => void }) {
  return (
    <FilterMenu
      icon="layers"
      name="Type"
      valueLabel={value === "any" ? null : WORK_ITEM_TYPE_LABELS[value]}
      placeholder="Filter by type…"
      onClear={() => onChange("any")}
      items={[
        { id: "any", label: "Any type", selected: value === "any", icon: <Icon name="layers" size={14} />, onSelect: () => onChange("any") },
        ...TYPE_ORDER.map((type) => ({
          id: type,
          label: WORK_ITEM_TYPE_LABELS[type],
          selected: type === value,
          icon: <TypeIcon type={type} />,
          onSelect: () => onChange(type),
        })),
      ]}
    />
  );
}
