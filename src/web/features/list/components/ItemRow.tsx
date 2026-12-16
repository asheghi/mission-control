import type { TargetedMouseEvent } from "preact";
import { absoluteTime } from "../../../lib/dates/absoluteTime";
import type { Directory } from "../../../lib/directory/directoryTypes";
import { AssigneePicker } from "../../../ui/work/AssigneePicker";
import { Avatar } from "../../../ui/primitives/Avatar";
import { cn } from "../../../ui/primitives/cn";
import { DueBadge } from "../../../ui/work/DueBadge";
import { DueDatePicker } from "../../../ui/work/DueDatePicker";
import { EstimateBadge } from "../../../ui/work/EstimateBadge";
import { EstimatePicker } from "../../../ui/work/EstimatePicker";
import { Icon } from "../../../ui/icons/Icon";
import { LabelBadge } from "../../../ui/work/LabelBadge";
import { PRIORITY_LABELS } from "../../../ui/work/priorityLabels";
import { PriorityIcon } from "../../../ui/work/PriorityIcon";
import { PriorityPicker } from "../../../ui/work/PriorityPicker";
import { PropertyTrigger } from "../../../ui/work/PropertyTrigger";
import { STATUS_LABELS } from "../../../ui/work/statusLabels";
import { StatusIcon } from "../../../ui/work/StatusIcon";
import { StatusPicker } from "../../../ui/work/StatusPicker";
import { TypeBadge } from "../../../ui/work/TypeBadge";
import { TypeIcon } from "../../../ui/work/TypeIcon";
import type { ListColumnId } from "../columns/types";
import { compactRelativeTime } from "../compactRelativeTime";
import type { ListState, TableItem } from "../types";
import { labelColor } from "./labelColor";
import { PropCell } from "./PropCell";
const MAX_INLINE_LABELS = 2;

function TimeCell({ class: className, at, verb }: { class: string; at: string | null; verb: string }) {
  return (
    <td class={className}>
      {at !== null ? <time dateTime={at} title={`${verb} ${absoluteTime(at)}`}>{compactRelativeTime(at)}</time> : null}
    </td>
  );
}

export function ItemRow({ item, list, directory, columns }: { item: TableItem; list: ListState; directory: Directory; columns: ReadonlySet<ListColumnId> }) {
  const show = (id: ListColumnId): boolean => columns.has(id);
  const selected = list.selected.has(item.id);
  const href = `#/item/${item.id}`;
  const shown = show("labels") ? item.labels.slice(0, MAX_INLINE_LABELS) : [];
  const hidden = show("labels") ? item.labels.length - shown.length : 0;
  const done = item.status === "done";

  // A click on the row's empty space opens the item; controls keep their own
  // behaviour (popover content is rendered inside the cell, so it is excluded too).
  const onRowClick = (event: TargetedMouseEvent<HTMLTableRowElement>): void => {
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
      {show("id") ? <td class="wl-col-id"><a class="list-item-id" href={href} tabIndex={-1}>{item.id}</a></td> : null}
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
      {show("type") ? <td class="wl-col-type"><TypeBadge type={item.type} /></td> : null}
      {show("status") ? <PropCell class="wl-col-status">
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
      </PropCell> : null}
      {show("priority") ? <PropCell class="wl-col-priority">
        <PriorityPicker
          value={item.priority}
          onChange={(priority) => list.updateRow(item.id, { priority }, { priority })}
          trigger={(props) => (
            <PropertyTrigger triggerProps={props} label={`Priority: ${PRIORITY_LABELS[item.priority]}. Change priority`} class="wl-trigger">
              <PriorityIcon priority={item.priority} />
            </PropertyTrigger>
          )}
        />
      </PropCell> : null}
      {show("assignee") ? <PropCell class="wl-col-assignee">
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
      </PropCell> : null}
      {show("due") ? <PropCell class="wl-col-due">
        <DueDatePicker
          value={item.dueDate}
          onChange={(dueDate) => list.updateRow(item.id, { dueDate }, { dueDate })}
          trigger={(props) => (
            <PropertyTrigger triggerProps={props} label={item.dueDate === null ? "Set due date" : `Due ${item.dueDate}. Change due date`} class={cn("wl-trigger", item.dueDate === null && "wl-ghost-trigger")}>
              {item.dueDate === null ? <Icon name="calendar" size={14} /> : <DueBadge date={item.dueDate} done={done} />}
            </PropertyTrigger>
          )}
        />
      </PropCell> : null}
      {show("estimate") ? <PropCell class="wl-col-estimate">
        <EstimatePicker
          value={item.estimate}
          onChange={(estimate) => list.updateRow(item.id, { estimate }, { estimate })}
          trigger={(props) => (
            <PropertyTrigger triggerProps={props} label={item.estimate === null ? "Set estimate" : `Estimate ${item.estimate} points. Change estimate`} class={cn("wl-trigger", item.estimate === null && "wl-ghost-trigger")}>
              {item.estimate === null ? <Icon name="target" size={14} /> : <EstimateBadge estimate={item.estimate} />}
            </PropertyTrigger>
          )}
        />
      </PropCell> : null}
      {show("created") ? <TimeCell class="wl-col-created" at={item.createdAt} verb="Created" /> : null}
      {show("updated") ? <TimeCell class="wl-col-updated" at={item.updatedAt} verb="Updated" /> : null}
    </tr>
  );
}
