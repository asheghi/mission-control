import { addDays } from "../../lib/dates/addDays";
import { formatDueDate } from "../../lib/dates/formatDueDate";
import { localToday } from "../../lib/dates/localToday";
import { Icon } from "../icons/Icon";
import { Popover } from "../overlays/Popover";
import { Input } from "../primitives/Input";
import { DueBadge } from "./DueBadge";
import type { PickerProps } from "./pickerTypes";
import { PropertyTrigger } from "./PropertyTrigger";

export function DueDatePicker({ value, onChange, trigger, align }: PickerProps<string | null>) {
  const today = localToday();
  const nextMonday = addDays(today, ((8 - new Date().getDay()) % 7) || 7);
  const quick: readonly [string, string][] = [
    ["Today", today],
    ["Tomorrow", addDays(today, 1)],
    ["Next week", nextMonday],
    ["In 2 weeks", addDays(today, 14)],
  ];
  return (
    <Popover
      align={align ?? "start"}
      width={240}
      trigger={trigger ?? ((props) => (
        <PropertyTrigger triggerProps={props} label={value === null ? "Set due date" : `Due ${value}`}>
          {value === null ? <><Icon name="calendar" size={14} /><span class="muted">No due date</span></> : <DueBadge date={value} />}
        </PropertyTrigger>
      ))}
    >
      {(close) => (
        <div class="due-picker">
          <div class="due-picker-quick">
            {quick.map(([label, date]) => (
              <button key={label} type="button" class="ui-menu-item" onClick={() => { close(); onChange(date); }}>
                <span class="ui-menu-item-label">{label}</span>
                <span class="muted">{formatDueDate(date)}</span>
              </button>
            ))}
          </div>
          <div class="due-picker-custom">
            <Input
              type="date"
              data-autofocus
              aria-label="Due date"
              value={value ?? ""}
              onChange={(event) => {
                const next = event.currentTarget.value;
                if (next !== "") { close(); onChange(next); }
              }}
            />
          </div>
          {value !== null ? (
            <button type="button" class="ui-menu-item ui-menu-item-destructive" onClick={() => { close(); onChange(null); }}>
              <Icon name="x" size={14} /> <span class="ui-menu-item-label">Clear due date</span>
            </button>
          ) : null}
        </div>
      )}
    </Popover>
  );
}
