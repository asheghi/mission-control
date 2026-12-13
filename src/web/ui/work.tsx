// Work-item vocabulary shared by every view: how a status, priority, type,
// label, due date, estimate, or assignee looks — and the pickers that change
// them. One definition, so a status never reads differently in two places.
import type { ComponentChildren, JSX } from "preact";
import { useState } from "preact/hooks";
import type { Priority, WorkItemType, WorkStatus } from "../../domain/types";
import { WORK_ITEM_TYPE_LABELS } from "../../domain/types";
import * as api from "../api.js";
import { addDays, dueState, formatDueDate, localToday } from "../lib/dates";
import { refreshLabels, suggestLabelColor, useDirectory } from "../lib/directory";
import type { LabelSummary } from "../lib/types";
import { Icon, type IconName } from "./icons";
import { Command, Popover, type CommandItem, type PopoverTriggerProps } from "./overlays";
import { Avatar, Button, cn, Input } from "./primitives";
import { toast } from "./toast";

// ------------------------------------------------------------------ Status

export const STATUS_ORDER: readonly WorkStatus[] = ["todo", "doing", "blocked", "done"];
export const STATUS_LABELS: Readonly<Record<WorkStatus, string>> = {
  todo: "To do",
  doing: "In progress",
  blocked: "Blocked",
  done: "Done",
};

/** Linear-style status glyph: empty, half, blocked, and completed circles. */
export function StatusIcon({ status, size = 14 }: { status: WorkStatus; size?: number }) {
  return (
    <svg class={`status-icon status-icon-${status}`} width={size} height={size} viewBox="0 0 14 14" aria-hidden="true">
      {status === "todo" ? <circle cx="7" cy="7" r="5.5" fill="none" stroke="currentColor" stroke-width="1.5" /> : null}
      {status === "doing" ? (
        <>
          <circle cx="7" cy="7" r="5.5" fill="none" stroke="currentColor" stroke-width="1.5" />
          <path d="M7 3.5A3.5 3.5 0 0 1 7 10.5Z" fill="currentColor" />
        </>
      ) : null}
      {status === "blocked" ? (
        <>
          <circle cx="7" cy="7" r="6" fill="currentColor" />
          <path d="M4.5 7h5" stroke="var(--background)" stroke-width="1.6" stroke-linecap="round" />
        </>
      ) : null}
      {status === "done" ? (
        <>
          <circle cx="7" cy="7" r="6" fill="currentColor" />
          <path d="M4.3 7.2 6.2 9 9.7 5.3" fill="none" stroke="var(--background)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
        </>
      ) : null}
    </svg>
  );
}

export function StatusBadge({ status, class: className }: { status: WorkStatus; class?: string }) {
  return (
    <span class={cn("status-badge", `status-${status}`, className)}>
      <StatusIcon status={status} size={12} />
      {STATUS_LABELS[status]}
    </span>
  );
}

// ---------------------------------------------------------------- Priority

export const PRIORITY_ORDER: readonly Priority[] = [0, 1, 2, 3];
export const PRIORITY_LABELS: Readonly<Record<Priority, string>> = { 0: "Urgent", 1: "High", 2: "Medium", 3: "Low" };

export function PriorityIcon({ priority, size = 14 }: { priority: Priority; size?: number }) {
  if (priority === 0) {
    return (
      <svg class="priority-icon priority-0" width={size} height={size} viewBox="0 0 14 14" aria-hidden="true">
        <rect x="1" y="1" width="12" height="12" rx="3" fill="currentColor" />
        <path d="M7 4v3.6M7 9.8v.1" stroke="var(--background)" stroke-width="1.8" stroke-linecap="round" />
      </svg>
    );
  }
  const filled = 4 - priority; // P1 → 3 bars, P2 → 2, P3 → 1
  return (
    <svg class={`priority-icon priority-${priority}`} width={size} height={size} viewBox="0 0 14 14" aria-hidden="true">
      {[0, 1, 2].map((index) => (
        <rect key={index} x={1.5 + index * 4} y={9 - index * 3} width="3" height={3.5 + index * 3} rx="1" fill="currentColor" opacity={index < filled ? 1 : 0.25} />
      ))}
    </svg>
  );
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  return (
    <span class={cn("priority-badge", `priority-${priority}`)} title={`Priority: ${PRIORITY_LABELS[priority]} (P${priority})`}>
      <PriorityIcon priority={priority} size={12} />
      P{priority}
    </span>
  );
}

// -------------------------------------------------------------------- Type

export const TYPE_ORDER: readonly WorkItemType[] = ["feature", "user_story", "bug", "task"];
const TYPE_ICONS: Readonly<Record<WorkItemType, IconName>> = {
  feature: "sparkles",
  user_story: "story",
  bug: "bug",
  task: "task",
};

export function TypeIcon({ type, size = 14 }: { type: WorkItemType; size?: number }) {
  return (
    <span class={`type-icon type-${type}`} title={WORK_ITEM_TYPE_LABELS[type]}>
      <Icon name={TYPE_ICONS[type]} size={size} />
    </span>
  );
}

export function TypeBadge({ type }: { type: WorkItemType }) {
  return (
    <span class={cn("type-badge", `type-${type}`)}>
      <Icon name={TYPE_ICONS[type]} size={12} />
      {WORK_ITEM_TYPE_LABELS[type]}
    </span>
  );
}

// ------------------------------------------------------- Label, due, estimate

export function LabelBadge({ label, onRemove }: { label: LabelSummary; onRemove?: () => void }) {
  return (
    <span class="label-badge" title={label.name}>
      <span class="label-dot" style={`background:${label.color}`} />
      <span class="label-name">{label.name}</span>
      {onRemove !== undefined ? (
        <button type="button" class="label-remove" aria-label={`Remove label ${label.name}`} onClick={onRemove}>
          <Icon name="x" size={11} />
        </button>
      ) : null}
    </span>
  );
}

export function DueBadge({ date, done = false, compact = false }: { date: string; done?: boolean; compact?: boolean }) {
  const state = done ? "later" : dueState(date);
  const text = formatDueDate(date);
  return (
    <span class={cn("due-badge", `due-${state}`, compact && "due-compact")} title={`Due ${date}${state === "overdue" ? " (overdue)" : ""}`}>
      <Icon name="calendar" size={12} />
      {text}
    </span>
  );
}

export function EstimateBadge({ estimate }: { estimate: number }) {
  return (
    <span class="estimate-badge" title={`Estimate: ${estimate} point${estimate === 1 ? "" : "s"}`}>
      {estimate}
      <span class="estimate-unit">pt</span>
    </span>
  );
}

export function AssigneeLabel({ assignee }: { assignee: { name: string; kind: "human" | "agent" } | null }) {
  const directory = useDirectory();
  if (assignee === null) {
    return <span class="assignee-label is-empty"><span class="ui-avatar ui-avatar-xs ui-avatar-empty"><Icon name="user" size={10} /></span>Unassigned</span>;
  }
  const color = directory.participants.find((participant) => participant.name === assignee.name)?.avatarColor;
  return (
    <span class="assignee-label">
      <Avatar name={assignee.name} kind={assignee.kind} size="xs" {...(color !== undefined ? { color } : {})} />
      {assignee.name}
    </span>
  );
}

// ---------------------------------------------------------------- Pickers

/** A compact, borderless button that shows a property and opens its picker. */
export function PropertyTrigger({ triggerProps, children, label, class: className, variant = "ghost" }: {
  triggerProps: PopoverTriggerProps;
  children: ComponentChildren;
  label: string;
  class?: string;
  variant?: "ghost" | "outline";
}) {
  const { ref, ...rest } = triggerProps;
  return (
    <button
      type="button"
      ref={ref as (element: HTMLButtonElement | null) => void}
      class={cn("property-trigger", `property-trigger-${variant}`, className)}
      aria-label={label}
      title={label}
      {...rest}
    >
      {children}
    </button>
  );
}

type TriggerRenderer = (props: PopoverTriggerProps) => JSX.Element;

interface PickerProps<T> {
  value: T;
  onChange: (value: T) => void;
  trigger?: TriggerRenderer;
  disabled?: boolean;
  align?: "start" | "end" | "center";
}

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

export function AssigneePicker({ value, onChange, trigger, align }: PickerProps<number | null>) {
  const directory = useDirectory();
  const current = directory.participants.find((participant) => participant.id === value) ?? null;
  return (
    <Popover
      align={align ?? "start"}
      role="listbox"
      width={240}
      trigger={trigger ?? ((props) => (
        <PropertyTrigger triggerProps={props} label={`Assignee: ${current?.name ?? "Unassigned"}`}>
          <AssigneeLabel assignee={current} />
        </PropertyTrigger>
      ))}
    >
      {(close) => (
        <Command
          placeholder="Assign to…"
          items={[
            {
              id: "none",
              label: "Unassigned",
              icon: <span class="ui-avatar ui-avatar-xs ui-avatar-empty"><Icon name="user" size={10} /></span>,
              selected: value === null,
              onSelect: () => { close(); if (value !== null) onChange(null); },
            },
            ...(directory.me !== null ? [{
              id: "me",
              label: `Assign to me (${directory.me.name})`,
              keywords: "me myself",
              icon: <Avatar name={directory.me.name} kind={directory.me.kind} color={directory.me.avatarColor} size="xs" />,
              onSelect: () => { close(); if (directory.me !== null && value !== directory.me.id) onChange(directory.me.id); },
            } satisfies CommandItem] : []),
            ...directory.participants.map((participant) => ({
              id: `p${participant.id}`,
              label: participant.name,
              keywords: participant.kind,
              group: participant.kind === "agent" ? "Agents" : "People",
              icon: <Avatar name={participant.name} kind={participant.kind} color={participant.avatarColor} size="xs" />,
              selected: participant.id === value,
              onSelect: () => { close(); if (participant.id !== value) onChange(participant.id); },
            })),
          ]}
        />
      )}
    </Popover>
  );
}

/** Multi-select label picker with inline "create label". `value` is label names. */
export function LabelPicker({ value, onChange, trigger, align }: PickerProps<readonly string[]>) {
  const directory = useDirectory();
  const selected = new Set(value.map((name) => name.toLowerCase()));
  const toggle = (name: string): void => {
    const lowered = name.toLowerCase();
    onChange(selected.has(lowered) ? value.filter((entry) => entry.toLowerCase() !== lowered) : [...value, name]);
  };
  const create = async (name: string): Promise<void> => {
    try {
      await api.createLabel({ name, color: suggestLabelColor(name) });
      await refreshLabels();
      onChange([...value, name]);
    } catch (error) {
      toast.error("Could not create label", error instanceof Error ? error.message : undefined);
    }
  };
  return (
    <Popover
      align={align ?? "start"}
      role="listbox"
      width={260}
      trigger={trigger ?? ((props) => (
        <PropertyTrigger triggerProps={props} label="Labels">
          <Icon name="tag" size={14} />
          <span>{value.length === 0 ? "Add label" : `${value.length} label${value.length === 1 ? "" : "s"}`}</span>
        </PropertyTrigger>
      ))}
    >
      <Command
        placeholder="Search or create label…"
        emptyText="No labels match."
        items={directory.labels.map((label) => ({
          id: `l${label.id}`,
          label: label.name,
          icon: <span class="label-dot" style={`background:${label.color}`} />,
          selected: selected.has(label.name.toLowerCase()),
          onSelect: () => toggle(label.name),
        }))}
        footer={(query) => {
          const name = query.trim();
          if (name === "" || name.length > 64 || directory.labels.some((label) => label.name.toLowerCase() === name.toLowerCase())) return null;
          return (
            <button type="button" class="ui-command-create" onClick={() => void create(name)}>
              <Icon name="plus" size={14} /> Create label “{name}”
            </button>
          );
        }}
      />
    </Popover>
  );
}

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
                const next = (event.currentTarget as HTMLInputElement).value;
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
            <Input type="number" min={0} max={999} placeholder="Custom" value={custom} aria-label="Custom estimate" onInput={(event) => setCustom((event.currentTarget as HTMLInputElement).value)} />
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
