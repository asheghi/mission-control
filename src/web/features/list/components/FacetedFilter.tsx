import { Badge } from "../../../ui/primitives/Badge";
import { cn } from "../../../ui/primitives/cn";
import { Command } from "../../../ui/overlays/Command";
import { Icon } from "../../../ui/icons/Icon";
import { Popover } from "../../../ui/overlays/Popover";
import type { CommandItem } from "../../../ui/overlays/Command";
import type { ListFilters } from "../types";
import { splitList } from "../filters/splitList";
import type { FacetOption } from "./types";
interface FacetedFilterProps {
  facet: keyof ListFilters;
  title: string;
  options: readonly FacetOption[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  /** Several values may be picked; `value` is then a comma list and the menu stays open. */
  multiple?: boolean;
}

const MAX_SHOWN_VALUES = 2;

/** shadcn's data-table faceted filter: a dashed button that opens a Command. */
export function FacetedFilter({ facet, title, options, value, onChange, disabled = false, multiple = false }: FacetedFilterProps) {
  const values = multiple ? splitList(value) : value === "" ? [] : [value];
  const picked = values.map((entry) => options.find((option) => option.value === entry) ?? { value: entry, label: entry });
  const summary = picked.map((option) => option.label).join(", ");
  const toggle = (entry: string): string => {
    if (!multiple) return entry === value ? "" : entry;
    const next = values.includes(entry) ? values.filter((existing) => existing !== entry) : [...values, entry];
    // Keep the option order, so the URL does not depend on click order.
    return options.map((option) => option.value).filter((candidate) => next.includes(candidate)).join(",");
  };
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
            aria-label={value === "" ? `Filter by ${title.toLowerCase()}` : `${title}: ${summary}. Change filter`}
            {...rest}
          >
            <Icon name="plus" size={14} class="wl-facet-plus" />
            <span>{title}</span>
            {value !== "" ? (
              <>
                <span class="wl-facet-sep" aria-hidden="true" />
                {picked.length > MAX_SHOWN_VALUES ? (
                  <Badge variant="secondary" class="wl-facet-value">{picked.length} selected</Badge>
                ) : picked.map((option) => (
                  <Badge key={option.value} variant="secondary" class="wl-facet-value">
                    {"icon" in option ? option.icon : null}
                    <span>{option.label}</span>
                  </Badge>
                ))}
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
            selected: values.includes(option.value),
            onSelect: () => {
              if (!multiple) close();
              onChange(toggle(option.value));
            },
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
