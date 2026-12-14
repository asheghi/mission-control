import { useState } from "preact/hooks";
import { Icon } from "../icons/Icon";
import { Popover } from "../overlays/Popover";
import { Button } from "../primitives/Button";
import { Input } from "../primitives/Input";
import type { PickerProps } from "./pickerTypes";
import { PropertyTrigger } from "./PropertyTrigger";

const ESTIMATE_SCALE = [0, 1, 2, 3, 5, 8, 13, 21] as const;

export function EstimatePicker({ value, onChange, trigger, align }: PickerProps<number | null>) {
  const [custom, setCustom] = useState("");
  return (
    <Popover
      align={align ?? "start"}
      width={232}
      trigger={trigger ?? ((props) => (
        <PropertyTrigger triggerProps={props} label={value === null ? "Set estimate" : `Estimate ${value} points`}>
          <Icon name="target" size={14} />
          <span class={value === null ? "muted" : ""}>{value === null ? "No estimate" : `${value} point${value === 1 ? "" : "s"}`}</span>
        </PropertyTrigger>
      ))}
    >
      {(close) => (
        <div class="estimate-picker">
          <div class="estimate-grid" role="group" aria-label="Estimate in points">
            {ESTIMATE_SCALE.map((points) => (
              <Button
                key={points}
                size="sm"
                variant={points === value ? "default" : "outline"}
                data-autofocus={points === (value ?? 1) || undefined}
                onClick={() => { close(); onChange(points); }}
              >
                {points}
              </Button>
            ))}
          </div>
          <form
            class="estimate-custom"
            onSubmit={(event) => {
              event.preventDefault();
              const parsed = Number(custom);
              if (Number.isInteger(parsed) && parsed >= 0 && parsed <= 999) { close(); onChange(parsed); }
            }}
          >
            <Input type="number" min={0} max={999} placeholder="Custom" value={custom} aria-label="Custom estimate" onInput={(event) => { setCustom(event.currentTarget.value); }} />
            <Button type="submit" size="sm" variant="secondary">Set</Button>
          </form>
          {value !== null ? (
            <button type="button" class="ui-menu-item ui-menu-item-destructive" onClick={() => { close(); onChange(null); }}>
              <Icon name="x" size={14} /> <span class="ui-menu-item-label">Clear estimate</span>
            </button>
          ) : null}
        </div>
      )}
    </Popover>
  );
}
