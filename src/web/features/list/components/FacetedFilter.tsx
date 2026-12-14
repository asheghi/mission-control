import { Badge } from "../../../ui/primitives/Badge";
import { cn } from "../../../ui/primitives/cn";
import { Command } from "../../../ui/overlays/Command";
import { Icon } from "../../../ui/icons/Icon";
import { Popover } from "../../../ui/overlays/Popover";
import type { CommandItem } from "../../../ui/overlays/Command";
import type { ListFilters } from "../types";
import type { FacetOption } from "./types";
interface FacetedFilterProps {
  facet: keyof ListFilters;
  title: string;
  options: readonly FacetOption[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

/** shadcn's data-table faceted filter: a dashed button that opens a Command. */
export function FacetedFilter({ facet, title, options, value, onChange, disabled = false }: FacetedFilterProps) {
  const selected = options.find((option) => option.value === value);
  return (
    <Popover
      role="listbox"
      align="start"
      width={240}
      trigger={(props) => {
        const { ref, ...rest } = props;
        return (
          <button
            type="button"
            ref={ref}
            class={cn("wl-facet", value !== "" && "is-active")}
            data-facet={facet}
            disabled={disabled}
            aria-label={value === "" ? `Filter by ${title.toLowerCase()}` : `${title}: ${selected?.label ?? value}. Change filter`}
            {...rest}
          >
            <Icon name="plus" size={14} class="wl-facet-plus" />
            <span>{title}</span>
            {value !== "" ? (
              <>
                <span class="wl-facet-sep" aria-hidden="true" />
                <Badge variant="secondary" class="wl-facet-value">
                  {selected?.icon}
                  <span>{selected?.label ?? value}</span>
                </Badge>
              </>
            ) : null}
          </button>
        );
      }}
    >
      {(close) => (
        <Command
          placeholder={title}
          emptyText="No matches."
          items={options.map((option): CommandItem => ({
            id: option.value,
            label: option.label,
            ...(option.icon !== undefined ? { icon: option.icon } : {}),
            ...(option.keywords !== undefined ? { keywords: option.keywords } : {}),
            ...(option.group !== undefined ? { group: option.group } : {}),
            selected: option.value === value,
            onSelect: () => { close(); onChange(option.value === value ? "" : option.value); },
          }))}
          {...(value !== "" ? {
            footer: () => (
              <button type="button" class="ui-command-create wl-facet-clear" onClick={() => { close(); onChange(""); }}>
                <Icon name="x" size={14} /> Clear filter
              </button>
            ),
          } : {})}
        />
      )}
    </Popover>
  );
}
