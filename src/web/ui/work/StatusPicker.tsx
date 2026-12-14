import type { WorkStatus } from "../../../domain/types";
import { Command } from "../overlays/Command";
import { Popover } from "../overlays/Popover";
import type { PickerProps } from "./pickerTypes";
import { PropertyTrigger } from "./PropertyTrigger";
import { STATUS_LABELS } from "./statusLabels";
import { STATUS_ORDER } from "./statusOrder";
import { StatusIcon } from "./StatusIcon";

export function StatusPicker({ value, onChange, trigger, align }: PickerProps<WorkStatus>) {
  return (
    <Popover
      align={align ?? "start"}
      role="listbox"
      width={220}
      trigger={trigger ?? ((props) => (
        <PropertyTrigger triggerProps={props} label={`Status: ${STATUS_LABELS[value]}`}>
          <StatusIcon status={value} />
          <span>{STATUS_LABELS[value]}</span>
        </PropertyTrigger>
      ))}
    >
      {(close) => (
        <Command
          placeholder="Change status…"
          items={STATUS_ORDER.map((status, index) => ({
            id: status,
            label: STATUS_LABELS[status],
            icon: <StatusIcon status={status} />,
            hint: String(index + 1),
            selected: status === value,
            onSelect: () => { close(); if (status !== value) onChange(status); },
          }))}
        />
      )}
    </Popover>
  );
}
