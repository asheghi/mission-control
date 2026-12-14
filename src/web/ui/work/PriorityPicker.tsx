import type { Priority } from "../../../domain/types";
import { Command } from "../overlays/Command";
import { Popover } from "../overlays/Popover";
import type { PickerProps } from "./pickerTypes";
import { PRIORITY_LABELS } from "./priorityLabels";
import { PRIORITY_ORDER } from "./priorityOrder";
import { PriorityIcon } from "./PriorityIcon";
import { PropertyTrigger } from "./PropertyTrigger";

export function PriorityPicker({ value, onChange, trigger, align }: PickerProps<Priority>) {
  return (
    <Popover
      align={align ?? "start"}
      role="listbox"
      width={220}
      trigger={trigger ?? ((props) => (
        <PropertyTrigger triggerProps={props} label={`Priority: ${PRIORITY_LABELS[value]}`}>
          <PriorityIcon priority={value} />
          <span>{PRIORITY_LABELS[value]}</span>
        </PropertyTrigger>
      ))}
    >
      {(close) => (
        <Command
          placeholder="Set priority…"
          items={PRIORITY_ORDER.map((priority) => ({
            id: String(priority),
            label: PRIORITY_LABELS[priority],
            keywords: `p${priority}`,
            icon: <PriorityIcon priority={priority} />,
            hint: `P${priority}`,
            selected: priority === value,
            onSelect: () => { close(); if (priority !== value) onChange(priority); },
          }))}
        />
      )}
    </Popover>
  );
}
