// All work — a shadcn "data table": faceted filters, inline-editable property
// cells, a floating bulk-action bar, and CSV export.
import type { ComponentChildren, JSX } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { Priority, WorkItemType, WorkStatus } from "../../../domain/types";
import { WORK_ITEM_TYPE_LABELS } from "../../../domain/types";
import { absoluteTime, addDays, formatDueDate, localToday } from "../../lib/dates";
import { useDirectory } from "../../lib/directory";
import type { Directory } from "../../lib/directory";
import type { LabelSummary } from "../../lib/types";
import {
  AssigneePicker,
  Avatar,
  Badge,
  Button,
  cn,
  Command,
  DueBadge,
  DueDatePicker,
  EmptyState,
  EstimateBadge,
  EstimatePicker,
  Icon,
  Input,
  Kbd,
  LabelBadge,
  Popover,
  PRIORITY_LABELS,
  PRIORITY_ORDER,
  PriorityIcon,
  PriorityPicker,
  PropertyTrigger,
  Skeleton,
  STATUS_LABELS,
  STATUS_ORDER,
  StatusIcon,
  StatusPicker,
  TYPE_ORDER,
  TypeIcon,
} from "../../ui";
import type { CommandItem, PopoverTriggerProps } from "../../ui";
import { hasActiveListFilters } from "./filters";
import { compactRelativeTime } from "./format";
import type { BulkPatch, ListFilters, ListState, TableItem } from "./types";

const COLUMN_COUNT = 9;
const MAX_INLINE_LABELS = 2;

function triggerRef(props: PopoverTriggerProps): (element: HTMLButtonElement | null) => void {
  return props.ref as (element: HTMLButtonElement | null) => void;
}

function labelColor(directory: Directory, id: number): string {
  return directory.labels.find((label) => label.id === id)?.color ?? "var(--muted-foreground)";
}

// ------------------------------------------------------------ Faceted filter

interface FacetOption {
  readonly value: string;
  readonly label: string;
  readonly icon?: ComponentChildren;
  readonly keywords?: string;
  readonly group?: string;
}

interface FacetedFilterProps {
  facet: keyof ListFilters;
  title: string;
  options: readonly FacetOption[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

/** shadcn's data-table faceted filter: a dashed button that opens a Command. */
function FacetedFilter({ facet, title, options, value, onChange, disabled = false }: FacetedFilterProps) {
  const selected = options.find((option) => option.value === value);
  return (
    <Popover
      role="listbox"
      align="start"
      width={240}
      trigger={(props) => {
        const { ref: _ref, ...rest } = props;
        return (
          <button
            type="button"
            ref={triggerRef(props)}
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

// ------------------------------------------------------------------ Toolbar

export function ListToolbar({ list }: { list: ListState }) {
  const directory = useDirectory();
  const searchRef = useRef<HTMLInputElement>(null);
  const active = hasActiveListFilters(list.filters) || list.searchDraft.trim() !== "";
  const disabled = list.bulkBusy;

  // "/" focuses search, as in most data tables (never while typing elsewhere).
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target !== null && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return;
      event.preventDefault();
      searchRef.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const me = directory.me;
  const assigneeOptions: FacetOption[] = [
    ...(me !== null ? [{
      value: String(me.id),
      label: `Me (${me.name})`,
      keywords: "me mine myself",
      icon: <Avatar name={me.name} kind={me.kind} color={me.avatarColor} size="xs" />,
    }] : []),
    { value: "unassigned", label: "Unassigned", keywords: "none nobody", icon: <span class="ui-avatar ui-avatar-xs ui-avatar-empty"><Icon name="user" size={10} /></span> },
    ...directory.participants
      .filter((participant) => participant.id !== me?.id)
      .map((participant) => ({
        value: String(participant.id),
        label: participant.name,
        keywords: participant.kind,
        group: participant.kind === "agent" ? "Agents" : "People",
        icon: <Avatar name={participant.name} kind={participant.kind} color={participant.avatarColor} size="xs" />,
      })),
  ];

  return (
    <div class="page-toolbar list-toolbar wl-toolbar" role="search" aria-label="Filter work items">
      <label class="wl-search">
        <Icon name="search" size={15} class="wl-search-icon" />
        <span class="sr-only">Search titles</span>
        <Input
          elementRef={searchRef}
          type="search"
          name="title-search"
          autoComplete="off"
          class="search-field"
          value={list.searchDraft}
          disabled={disabled}
          placeholder="Filter by title…"
          onInput={(event) => list.setSearchDraft(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape" && list.searchDraft !== "") {
              event.stopPropagation();
              list.setFilter("q", "");
            }
          }}
        />
      </label>
      <div class="wl-facets">
        <FacetedFilter
          facet="status"
          title="Status"
          value={list.filters.status}
          disabled={disabled}
          onChange={(value) => list.setFilter("status", value)}
          options={STATUS_ORDER.map((status) => ({ value: status, label: STATUS_LABELS[status], icon: <StatusIcon status={status} /> }))}
        />
        <FacetedFilter
          facet="type"
          title="Type"
          value={list.filters.type}
          disabled={disabled}
          onChange={(value) => list.setFilter("type", value)}
          options={TYPE_ORDER.map((type) => ({ value: type, label: WORK_ITEM_TYPE_LABELS[type], icon: <TypeIcon type={type} /> }))}
        />
        <FacetedFilter
          facet="assignee"
          title="Assignee"
          value={list.filters.assignee}
          disabled={disabled}
          onChange={(value) => list.setFilter("assignee", value)}
          options={assigneeOptions}
        />
        <FacetedFilter
          facet="label"
          title="Label"
          value={list.filters.label}
          disabled={disabled}
          onChange={(value) => list.setFilter("label", value)}
          options={directory.labels.map((label) => ({
            value: label.name,
            label: label.name,
            icon: <span class="label-dot" style={`background:${label.color}`} />,
          }))}
        />
        <button
          type="button"
          class={cn("wl-facet", "wl-toggle", list.filters.due === "overdue" && "is-active")}
          data-facet="due"
          aria-pressed={list.filters.due === "overdue"}
          disabled={disabled}
          title="Unfinished work due before today"
          onClick={() => list.setFilter("due", list.filters.due === "overdue" ? "" : "overdue")}
        >
          <Icon name="clock" size={14} />
          <span>Overdue</span>
        </button>
        {active ? (
          <Button variant="ghost" size="sm" class="clear-filters wl-reset" iconRight="x" disabled={disabled} onClick={list.clearFilters}>
            Reset
          </Button>
        ) : null}
      </div>
    </div>
  );
}

// -------------------------------------------------------------------- Table

function PropCell({ children, class: className }: { children: ComponentChildren; class?: string }) {
  return <td class={cn("wl-prop-cell", className)}>{children}</td>;
}

function ItemRow({ item, list, directory }: { item: TableItem; list: ListState; directory: Directory }) {
  const selected = list.selected.has(item.id);
  const href = `#/item/${item.id}`;
  const shown = item.labels.slice(0, MAX_INLINE_LABELS);
  const hidden = item.labels.length - shown.length;
  const done = item.status === "done";

  // A click on the row's empty space opens the item; controls keep their own
  // behaviour (popover content is rendered inside the cell, so it is excluded too).
  const onRowClick = (event: JSX.TargetedMouseEvent<HTMLTableRowElement>): void => {
    const target = event.target as HTMLElement;
    if (target.closest("a, button, input, label, .ui-popover") !== null) return;
    if (window.getSelection()?.toString()) return;
    location.hash = href;
  };

  return (
    <tr data-id={String(item.id)} data-state={selected ? "selected" : undefined} class={cn("wl-row", selected && "is-selected")} onClick={onRowClick}>
      <td class="cell-check wl-col-check">
        <input
          type="checkbox"
          class="ui-checkbox"
          name={`select-item-${item.id}`}
          aria-label={`Select #${item.id} ${item.title}`}
          checked={selected}
          disabled={list.bulkBusy}
          onChange={(event) => list.toggleSelected(item.id, event.currentTarget.checked)}
        />
      </td>
      <td class="wl-col-id"><a class="list-item-id" href={href} tabIndex={-1}>{item.id}</a></td>
      <td class="wl-col-title">
        <div class="wl-title">
          <TypeIcon type={item.type} />
          <a class="list-item-title" href={href}>{item.title}</a>
          {shown.length > 0 ? (
            <span class="wl-labels">
              {shown.map((label) => <LabelBadge key={label.id} label={{ id: label.id, name: label.name, color: labelColor(directory, label.id) }} />)}
              {hidden > 0 ? <span class="wl-more-labels" title={item.labels.slice(MAX_INLINE_LABELS).map((label) => label.name).join(", ")}>+{hidden}</span> : null}
            </span>
          ) : null}
        </div>
      </td>
      <PropCell class="wl-col-status">
        <StatusPicker
          value={item.status}
          onChange={(status) => list.updateRow(item.id, { status }, { status })}
          trigger={(props) => (
            <PropertyTrigger triggerProps={props} label={`Status: ${STATUS_LABELS[item.status]}. Change status`} class="wl-trigger">
              <span class={`status-marker status-${item.status}`}><StatusIcon status={item.status} /></span>
              <span class="wl-trigger-text">{STATUS_LABELS[item.status]}</span>
            </PropertyTrigger>
          )}
        />
      </PropCell>
      <PropCell class="wl-col-priority">
        <PriorityPicker
          value={item.priority}
          onChange={(priority) => list.updateRow(item.id, { priority }, { priority })}
          trigger={(props) => (
            <PropertyTrigger triggerProps={props} label={`Priority: ${PRIORITY_LABELS[item.priority]}. Change priority`} class="wl-trigger">
              <PriorityIcon priority={item.priority} />
            </PropertyTrigger>
          )}
        />
      </PropCell>
      <PropCell class="wl-col-assignee">
        <AssigneePicker
          value={item.assignee?.id ?? null}
          onChange={(assigneeId) => {
            const participant = assigneeId === null ? null : directory.participants.find((entry) => entry.id === assigneeId);
            if (participant === undefined) return;
            list.updateRow(
              item.id,
              { assignee: participant === null ? null : { id: participant.id, name: participant.name, kind: participant.kind } },
              { assigneeId },
            );
          }}
          trigger={(props) => {
            const assignee = item.assignee;
            const color = assignee === null ? undefined : directory.participants.find((entry) => entry.id === assignee.id)?.avatarColor;
            return (
              <PropertyTrigger triggerProps={props} label={`Assignee: ${assignee?.name ?? "Unassigned"}. Change assignee`} class="wl-trigger">
                {assignee === null
                  ? <><span class="ui-avatar ui-avatar-xs ui-avatar-empty"><Icon name="user" size={10} /></span><span class="wl-trigger-text wl-empty-text wl-unassigned-text">Unassigned</span></>
                  : <><Avatar name={assignee.name} kind={assignee.kind} size="xs" {...(color !== undefined ? { color } : {})} /><span class="wl-trigger-text">{assignee.name}</span></>}
              </PropertyTrigger>
            );
          }}
        />
      </PropCell>
      <PropCell class="wl-col-due">
        <DueDatePicker
          value={item.dueDate}
          onChange={(dueDate) => list.updateRow(item.id, { dueDate }, { dueDate })}
          trigger={(props) => (
            <PropertyTrigger triggerProps={props} label={item.dueDate === null ? "Set due date" : `Due ${item.dueDate}. Change due date`} class={cn("wl-trigger", item.dueDate === null && "wl-ghost-trigger")}>
              {item.dueDate === null ? <Icon name="calendar" size={14} /> : <DueBadge date={item.dueDate} done={done} />}
            </PropertyTrigger>
          )}
        />
      </PropCell>
      <PropCell class="wl-col-estimate">
        <EstimatePicker
          value={item.estimate}
          onChange={(estimate) => list.updateRow(item.id, { estimate }, { estimate })}
          trigger={(props) => (
            <PropertyTrigger triggerProps={props} label={item.estimate === null ? "Set estimate" : `Estimate ${item.estimate} points. Change estimate`} class={cn("wl-trigger", item.estimate === null && "wl-ghost-trigger")}>
              {item.estimate === null ? <Icon name="target" size={14} /> : <EstimateBadge estimate={item.estimate} />}
            </PropertyTrigger>
          )}
        />
      </PropCell>
      <td class="wl-col-updated">
        {item.updatedAt !== null ? <time dateTime={item.updatedAt} title={`Updated ${absoluteTime(item.updatedAt)}`}>{compactRelativeTime(item.updatedAt)}</time> : null}
      </td>
    </tr>
  );
}

function SkeletonRows() {
  return (
    <>
      {[62, 48, 71, 55, 40, 66, 52, 45].map((width, index) => (
        <tr key={index} class="wl-skeleton-row" aria-hidden="true">
          <td class="wl-col-check"><Skeleton class="wl-sk-check" /></td>
          <td class="wl-col-id"><Skeleton style="width:1.75rem" /></td>
          <td class="wl-col-title"><Skeleton style={`width:${width}%`} /></td>
          <td class="wl-col-status"><Skeleton style="width:5rem" /></td>
          <td class="wl-col-priority"><Skeleton style="width:4rem" /></td>
          <td class="wl-col-assignee"><Skeleton style="width:5.5rem" /></td>
          <td class="wl-col-due"><Skeleton style="width:3.5rem" /></td>
          <td class="wl-col-estimate"><Skeleton style="width:1.75rem" /></td>
          <td class="wl-col-updated"><Skeleton style="width:4rem" /></td>
        </tr>
      ))}
    </>
  );
}

export function ItemTable({ list, onCreate }: { list: ListState; onCreate: () => void }) {
  const directory = useDirectory();
  const selectAllRef = useRef<HTMLInputElement>(null);
  const hasFilters = hasActiveListFilters(list.filters) || list.searchDraft.trim() !== "";
  const allSelected = list.items.length > 0 && list.items.every((item) => list.selected.has(item.id));
  const someSelected = list.items.some((item) => list.selected.has(item.id));
  useEffect(() => {
    if (selectAllRef.current !== null) selectAllRef.current.indeterminate = someSelected && !allSelected;
  }, [allSelected, someSelected]);

  return (
    <div class="list-table-scroller wl-table-wrap" role="region" aria-label="Work items table" aria-busy={list.loading}>
      <table class="list-table wl-table">
        <caption class="sr-only">Filtered work items</caption>
        <thead>
          <tr>
            <th class="cell-check wl-col-check" scope="col">
              <input
                ref={selectAllRef}
                type="checkbox"
                class="ui-checkbox"
                name="select-all-loaded-items"
                aria-label="Select all loaded work items"
                checked={allSelected}
                disabled={list.bulkBusy || list.items.length === 0}
                onChange={(event) => list.toggleAll(event.currentTarget.checked)}
              />
            </th>
            <th scope="col" class="wl-col-id">ID</th>
            <th scope="col" class="wl-col-title">Title</th>
            <th scope="col" class="wl-col-status">Status</th>
            <th scope="col" class="wl-col-priority"><span class="wl-th-icon" title="Priority"><PriorityIcon priority={1} /></span><span class="sr-only">Priority</span></th>
            <th scope="col" class="wl-col-assignee">Assignee</th>
            <th scope="col" class="wl-col-due">Due</th>
            <th scope="col" class="wl-col-estimate"><span title="Estimate (points)">Est.</span></th>
            <th scope="col" class="wl-col-updated">Updated</th>
          </tr>
        </thead>
        <tbody>
          {list.items.map((item) => <ItemRow key={item.id} item={item} list={list} directory={directory} />)}
          {list.loading && list.items.length === 0 ? <SkeletonRows /> : null}
          {!list.loading && list.items.length === 0 && list.error === "" ? (
            <tr class="list-empty-row wl-empty-row">
              <td colSpan={COLUMN_COUNT}>
                {hasFilters ? (
                  <EmptyState
                    icon="filter"
                    title="No work items match these filters"
                    description="Try a different search, or reset the filters to see everything."
                    action={<Button variant="outline" size="sm" icon="x" onClick={list.clearFilters}>Reset filters</Button>}
                  />
                ) : (
                  <EmptyState
                    icon="inbox"
                    title="No work items yet"
                    description="Everything on the board shows up here. Create the first item to get started."
                    action={<Button size="sm" icon="plus" onClick={onCreate}>New item</Button>}
                  />
                )}
              </td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </div>
  );
}

// --------------------------------------------------------------- Bulk bar

interface BulkMenuProps {
  label: string;
  icon: ComponentChildren;
  disabled: boolean;
  width?: number;
  children: (close: () => void) => ComponentChildren;
}

function BulkMenu({ label, icon, disabled, width = 240, children }: BulkMenuProps) {
  return (
    <Popover
      side="top"
      align="center"
      width={width}
      role="listbox"
      trigger={(props) => {
        const { ref: _ref, ...rest } = props;
        return (
          <button type="button" ref={triggerRef(props)} class="wl-bulk-btn" disabled={disabled} aria-label={`${label} for selected items`} {...rest}>
            {icon}
            <span class="wl-bulk-btn-text">{label}</span>
          </button>
        );
      }}
    >
      {children}
    </Popover>
  );
}

function commandItems<T extends string | number>(
  close: () => void,
  entries: readonly { value: T; label: string; icon?: ComponentChildren; keywords?: string; group?: string }[],
  apply: (value: T, label: string) => void,
): CommandItem[] {
  return entries.map((entry) => ({
    id: String(entry.value),
    label: entry.label,
    ...(entry.icon !== undefined ? { icon: entry.icon } : {}),
    ...(entry.keywords !== undefined ? { keywords: entry.keywords } : {}),
    ...(entry.group !== undefined ? { group: entry.group } : {}),
    onSelect: () => { close(); apply(entry.value, entry.label); },
  }));
}

function BulkDueContent({ close, apply }: { close: () => void; apply: (date: string | null) => void }) {
  const today = localToday();
  const nextMonday = addDays(today, ((8 - new Date().getDay()) % 7) || 7);
  const quick: readonly [string, string][] = [
    ["Today", today],
    ["Tomorrow", addDays(today, 1)],
    ["Next week", nextMonday],
    ["In 2 weeks", addDays(today, 14)],
  ];
  return (
    <div class="due-picker">
      <div class="due-picker-quick">
        {quick.map(([label, date]) => (
          <button key={label} type="button" class="ui-menu-item" onClick={() => { close(); apply(date); }}>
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
          onChange={(event) => {
            const next = (event.currentTarget as HTMLInputElement).value;
            if (next !== "") { close(); apply(next); }
          }}
        />
      </div>
      <button type="button" class="ui-menu-item ui-menu-item-destructive" onClick={() => { close(); apply(null); }}>
        <Icon name="x" size={14} /> <span class="ui-menu-item-label">Clear due date</span>
      </button>
    </div>
  );
}

const ESTIMATE_SCALE = [0, 1, 2, 3, 5, 8, 13, 21] as const;

function BulkEstimateContent({ close, apply }: { close: () => void; apply: (estimate: number | null) => void }) {
  const [custom, setCustom] = useState("");
  return (
    <div class="estimate-picker">
      <div class="estimate-grid" role="group" aria-label="Estimate in points">
        {ESTIMATE_SCALE.map((points, index) => (
          <Button key={points} size="sm" variant="outline" data-autofocus={index === 1 || undefined} onClick={() => { close(); apply(points); }}>{points}</Button>
        ))}
      </div>
      <form
        class="estimate-custom"
        onSubmit={(event) => {
          event.preventDefault();
          const parsed = Number(custom);
          if (custom.trim() !== "" && Number.isInteger(parsed) && parsed >= 0 && parsed <= 999) { close(); apply(parsed); }
        }}
      >
        <Input type="number" min={0} max={999} placeholder="Custom" value={custom} aria-label="Custom estimate" onInput={(event) => setCustom((event.currentTarget as HTMLInputElement).value)} />
        <Button type="submit" size="sm" variant="secondary">Set</Button>
      </form>
      <button type="button" class="ui-menu-item ui-menu-item-destructive" onClick={() => { close(); apply(null); }}>
        <Icon name="x" size={14} /> <span class="ui-menu-item-label">Clear estimate</span>
      </button>
    </div>
  );
}

function BulkLabelsContent({ close, list, selectedItems, directory }: { close: () => void; list: ListState; selectedItems: readonly TableItem[]; directory: Directory }) {
  const countFor = (label: LabelSummary): number => selectedItems.filter((item) => item.labels.some((entry) => entry.id === label.id)).length;
  return (
    <Command
      placeholder="Add or remove label…"
      emptyText="No labels match."
      items={directory.labels.map((label): CommandItem => {
        const count = countFor(label);
        const all = count === selectedItems.length && count > 0;
        return {
          id: `l${label.id}`,
          label: label.name,
          icon: <span class="label-dot" style={`background:${label.color}`} />,
          hint: all ? "Remove" : count > 0 ? `${count}/${selectedItems.length} · Add` : "Add",
          selected: all,
          onSelect: () => {
            close();
            list.bulkApply(all ? { removeLabels: [label.name] } : { addLabels: [label.name] }, `${all ? "Removed" : "Added"} label “${label.name}”`);
          },
        };
      })}
    />
  );
}

export function BulkActionBar({ list }: { list: ListState }) {
  const directory = useDirectory();
  const count = list.selected.size;

  useEffect(() => {
    if (count === 0) return;
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      const target = event.target as HTMLElement | null;
      if (target !== null && (target.isContentEditable || target.tagName === "TEXTAREA" || (target.tagName === "INPUT" && (target as HTMLInputElement).type !== "checkbox"))) return;
      if (document.querySelector("dialog[open]") !== null) return;
      list.clearSelection();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [count, list.clearSelection]);

  if (count === 0) return null;
  const selectedItems = list.items.filter((item) => list.selected.has(item.id));
  const apply = (patch: BulkPatch, description: string): void => list.bulkApply(patch, description);
  const disabled = list.bulkBusy;
  const me = directory.me;

  return (
    <div class="wl-bulkbar" role="toolbar" aria-label="Bulk actions">
      <span class="wl-bulk-count" aria-live="polite">
        <strong>{count}</strong> selected
      </span>
      <span class="wl-bulk-sep" aria-hidden="true" />
      <BulkMenu label="Status" icon={<StatusIcon status="doing" />} disabled={disabled}>
        {(close) => (
          <Command
            placeholder="Set status…"
            items={commandItems<WorkStatus>(close, STATUS_ORDER.map((status) => ({ value: status, label: STATUS_LABELS[status], icon: <StatusIcon status={status} /> })), (status, label) => apply({ status }, `Status → ${label}`))}
          />
        )}
      </BulkMenu>
      <BulkMenu label="Priority" icon={<PriorityIcon priority={1} />} disabled={disabled}>
        {(close) => (
          <Command
            placeholder="Set priority…"
            items={commandItems<Priority>(close, PRIORITY_ORDER.map((priority) => ({ value: priority, label: PRIORITY_LABELS[priority], keywords: `p${priority}`, icon: <PriorityIcon priority={priority} /> })), (priority, label) => apply({ priority }, `Priority → ${label}`))}
          />
        )}
      </BulkMenu>
      <BulkMenu label="Assignee" icon={<Icon name="user" size={14} />} disabled={disabled}>
        {(close) => (
          <Command
            placeholder="Assign to…"
            items={commandItems<number>(close, [
              { value: 0, label: "Unassigned", keywords: "none nobody", icon: <span class="ui-avatar ui-avatar-xs ui-avatar-empty"><Icon name="user" size={10} /></span> },
              ...(me !== null ? [{ value: me.id, label: `Assign to me (${me.name})`, keywords: "me myself", icon: <Avatar name={me.name} kind={me.kind} color={me.avatarColor} size="xs" /> }] : []),
              ...directory.participants.filter((participant) => participant.id !== me?.id).map((participant) => ({
                value: participant.id,
                label: participant.name,
                keywords: participant.kind,
                group: participant.kind === "agent" ? "Agents" : "People",
                icon: <Avatar name={participant.name} kind={participant.kind} color={participant.avatarColor} size="xs" />,
              })),
            ], (id, label) => apply({ assigneeId: id === 0 ? null : id }, id === 0 ? "Unassigned" : `Assigned to ${label.replace(/^Assign to me \((.*)\)$/, "$1")}`))}
          />
        )}
      </BulkMenu>
      <BulkMenu label="Type" icon={<Icon name="layers" size={14} />} disabled={disabled}>
        {(close) => (
          <Command
            placeholder="Change type…"
            items={commandItems<WorkItemType>(close, TYPE_ORDER.map((type) => ({ value: type, label: WORK_ITEM_TYPE_LABELS[type], icon: <TypeIcon type={type} /> })), (type, label) => apply({ type }, `Type → ${label}`))}
          />
        )}
      </BulkMenu>
      <BulkMenu label="Due date" icon={<Icon name="calendar" size={14} />} disabled={disabled}>
        {(close) => <BulkDueContent close={close} apply={(dueDate) => apply({ dueDate }, dueDate === null ? "Cleared due date" : `Due ${formatDueDate(dueDate)}`)} />}
      </BulkMenu>
      <BulkMenu label="Estimate" icon={<Icon name="target" size={14} />} disabled={disabled} width={232}>
        {(close) => <BulkEstimateContent close={close} apply={(estimate) => apply({ estimate }, estimate === null ? "Cleared estimate" : `Estimate → ${estimate} pt`)} />}
      </BulkMenu>
      <BulkMenu label="Labels" icon={<Icon name="tag" size={14} />} disabled={disabled} width={260}>
        {(close) => <BulkLabelsContent close={close} list={list} selectedItems={selectedItems} directory={directory} />}
      </BulkMenu>
      <span class="wl-bulk-sep" aria-hidden="true" />
      <Button variant="ghost" size="sm" class="wl-bulk-clear" title="Clear selection (Esc)" loading={disabled} onClick={list.clearSelection}>
        Clear <Kbd class="wl-bulk-kbd">Esc</Kbd>
      </Button>
    </div>
  );
}

