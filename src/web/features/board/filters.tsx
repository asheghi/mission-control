// Board quick filters: client-side narrowing of the loaded cards. Pure helpers
// live beside the small filter menu so the view stays a layout.
import type { ComponentChildren } from "preact";
import type { WorkItemType } from "../../../domain/types";
import { WORK_ITEM_TYPE_LABELS } from "../../../domain/types";
import { Command, Icon, Popover, TYPE_ORDER, TypeIcon, Avatar, buttonClass, cn } from "../../ui";
import type { CommandItem, IconName } from "../../ui";
import type { Directory } from "../../lib/directory";
import type { BoardItem } from "./types";

/** `any` = no filter; `me` and `none` are resolved against the signed-in user. */
export type AssigneeFilter = "any" | "me" | "none" | number;

export interface BoardFilters {
  readonly query: string;
  readonly assignee: AssigneeFilter;
  readonly type: WorkItemType | "any";
  /** Label id, or `any`. */
  readonly label: number | "any";
}

export const EMPTY_FILTERS: BoardFilters = { query: "", assignee: "any", type: "any", label: "any" };

export function filtersActive(filters: BoardFilters): boolean {
  return filters.query.trim() !== "" || filters.assignee !== "any" || filters.type !== "any" || filters.label !== "any";
}

/** Keep the cards that match every active filter. Search matches title words or `#id`. */
export function filterBoardItems(items: readonly BoardItem[], filters: BoardFilters, meId: number | null): readonly BoardItem[] {
  const query = filters.query.trim().toLowerCase();
  const idQuery = /^#?(\d+)$/.exec(query)?.[1];
  return items.filter((item) => {
    if (query !== "" && !item.title.toLowerCase().includes(query) && (idQuery === undefined || String(item.id) !== idQuery)) return false;
    if (filters.type !== "any" && item.type !== filters.type) return false;
    if (filters.label !== "any" && !item.labels.some((label) => label.id === filters.label)) return false;
    switch (filters.assignee) {
      case "any":
        return true;
      case "none":
        return item.assignee === null;
      case "me":
        return meId !== null && item.assignee?.id === meId;
      default:
        return item.assignee?.id === filters.assignee;
    }
  });
}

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
              ref={ref as (element: HTMLButtonElement | null) => void}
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

export function AssigneeFilterMenu({ value, directory, onChange }: { value: AssigneeFilter; directory: Directory; onChange: (value: AssigneeFilter) => void }) {
  const person = typeof value === "number" ? directory.participants.find((participant) => participant.id === value) ?? null : null;
  const valueLabel = value === "any" ? null : value === "me" ? "Me" : value === "none" ? "Unassigned" : person?.name ?? `#${value}`;
  return (
    <FilterMenu
      icon="user"
      name="Assignee"
      valueLabel={valueLabel}
      placeholder="Filter by assignee…"
      onClear={() => onChange("any")}
      items={[
        { id: "any", label: "Anyone", selected: value === "any", icon: <Icon name="users" size={14} />, onSelect: () => onChange("any") },
        ...(directory.me !== null ? [{
          id: "me",
          label: "Me",
          keywords: `me ${directory.me.name}`,
          selected: value === "me",
          icon: <Avatar name={directory.me.name} kind={directory.me.kind} color={directory.me.avatarColor} size="xs" />,
          onSelect: () => onChange("me"),
        } satisfies CommandItem] : []),
        { id: "none", label: "Unassigned", selected: value === "none", icon: <span class="ui-avatar ui-avatar-xs ui-avatar-empty"><Icon name="user" size={10} /></span>, onSelect: () => onChange("none") },
        ...directory.participants.map((participant) => ({
          id: `p${participant.id}`,
          label: participant.name,
          keywords: participant.kind,
          group: participant.kind === "agent" ? "Agents" : "People",
          selected: participant.id === value,
          icon: <Avatar name={participant.name} kind={participant.kind} color={participant.avatarColor} size="xs" />,
          onSelect: () => onChange(participant.id),
        })),
      ]}
    />
  );
}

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

export function LabelFilterMenu({ value, directory, onChange }: { value: number | "any"; directory: Directory; onChange: (value: number | "any") => void }) {
  const label = value === "any" ? null : directory.labels.find((entry) => entry.id === value) ?? null;
  return (
    <FilterMenu
      icon="tag"
      name="Label"
      valueLabel={value === "any" ? null : label === null ? `#${value}` : <><span class="label-dot" style={`background:${label.color}`} />{label.name}</>}
      placeholder="Filter by label…"
      onClear={() => onChange("any")}
      items={[
        { id: "any", label: "Any label", selected: value === "any", icon: <Icon name="tag" size={14} />, onSelect: () => onChange("any") },
        ...directory.labels.map((entry) => ({
          id: `l${entry.id}`,
          label: entry.name,
          selected: entry.id === value,
          icon: <span class="label-dot" style={`background:${entry.color}`} />,
          onSelect: () => onChange(entry.id),
        })),
      ]}
    />
  );
}
