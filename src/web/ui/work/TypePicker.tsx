import type { WorkItemType } from "../../../domain/types";
import { WORK_ITEM_TYPE_LABELS } from "../../../domain/types/WORK_ITEM_TYPE_LABELS";
import { Command } from "../overlays/Command";
import { Popover } from "../overlays/Popover";
import type { PickerProps } from "./pickerTypes";
import { PropertyTrigger } from "./PropertyTrigger";
import { TYPE_ORDER } from "./typeOrder";
import { TypeIcon } from "./TypeIcon";

export function TypePicker({ value, onChange, trigger, align, allowTask = true }: PickerProps<WorkItemType> & { allowTask?: boolean }) {
  return (
    <Popover
      align={align ?? "start"}
      role="listbox"
      width={220}
      trigger={trigger ?? ((props) => (
        <PropertyTrigger triggerProps={props} label={`Type: ${WORK_ITEM_TYPE_LABELS[value]}`}>
          <TypeIcon type={value} />
          <span>{WORK_ITEM_TYPE_LABELS[value]}</span>
        </PropertyTrigger>
      ))}
    >
      {(close) => (
        <Command
          placeholder="Change type…"
          items={TYPE_ORDER.filter((type) => allowTask || type !== "task").map((type) => ({
            id: type,
            label: WORK_ITEM_TYPE_LABELS[type],
            icon: <TypeIcon type={type} />,
            selected: type === value,
            onSelect: () => { close(); if (type !== value) onChange(type); },
          }))}
        />
      )}
    </Popover>
  );
}
