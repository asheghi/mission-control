import type { ComponentChildren } from "preact";
import { Command } from "../../../ui/overlays/Command";
import { Icon } from "../../../ui/icons/Icon";
import { Popover } from "../../../ui/overlays/Popover";
import { buttonClass } from "../../../ui/primitives/buttonClass";
import { cn } from "../../../ui/primitives/cn";
import type { CommandItem } from "../../../ui/overlays/Command";
import type { IconName } from "../../../ui/icons/Icon";

interface FilterMenuProps {
  readonly icon: IconName;
  readonly name: string;
  /** Text shown when a value is chosen; null when the filter is off. */
  readonly valueLabel: ComponentChildren | null;
  readonly items: readonly CommandItem[];
  readonly onClear: () => void;
  readonly placeholder: string;
}

/** An outline button that opens a searchable list; shows its value when active. */
export function FilterMenu({ icon, name, valueLabel, items, onClear, placeholder }: FilterMenuProps) {
  const active = valueLabel !== null;
  return (
    <span class={cn("bd-filter", active && "is-active")}>
      <Popover
        role="listbox"
        width={240}
        trigger={(props) => {
          const { ref, ...rest } = props;
          return (
            <button
              type="button"
              ref={ref}
              class={buttonClass("outline", "sm", "bd-filter-trigger")}
              aria-label={active ? `${name} filter` : `Filter by ${name.toLowerCase()}`}
              {...rest}
            >
              <Icon name={icon} size={14} />
              <span>{name}</span>
              {active ? <><span class="bd-filter-sep" aria-hidden="true" /><span class="bd-filter-value">{valueLabel}</span></> : null}
            </button>
          );
        }}
      >
        {(close) => (
          <Command
            placeholder={placeholder}
            items={items.map((item) => ({ ...item, onSelect: () => { close(); item.onSelect(); } }))}
          />
        )}
      </Popover>
      {active ? (
        <button type="button" class="bd-filter-clear" aria-label={`Clear ${name.toLowerCase()} filter`} onClick={onClear}>
          <Icon name="x" size={12} />
        </button>
      ) : null}
    </span>
  );
}
