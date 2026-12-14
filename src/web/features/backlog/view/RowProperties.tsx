import type { Priority, WorkStatus } from "../../../../domain/types";
import { useDirectory } from "../../../lib/directory/useDirectory";
import { Avatar } from "../../../ui/primitives/Avatar";
import { cn } from "../../../ui/primitives/cn";
import { AssigneePicker } from "../../../ui/work/AssigneePicker";
import { DueBadge } from "../../../ui/work/DueBadge";
import { DueDatePicker } from "../../../ui/work/DueDatePicker";
import { EstimateBadge } from "../../../ui/work/EstimateBadge";
import { EstimatePicker } from "../../../ui/work/EstimatePicker";
import { Icon } from "../../../ui/icons/Icon";
import { LabelBadge } from "../../../ui/work/LabelBadge";
import { LabelPicker } from "../../../ui/work/LabelPicker";
import { PRIORITY_LABELS } from "../../../ui/work/priorityLabels";
import { PriorityIcon } from "../../../ui/work/PriorityIcon";
import { PriorityPicker } from "../../../ui/work/PriorityPicker";
import { PropertyTrigger } from "../../../ui/work/PropertyTrigger";
import { STATUS_LABELS } from "../../../ui/work/statusLabels";
import { StatusIcon } from "../../../ui/work/StatusIcon";
import { StatusPicker } from "../../../ui/work/StatusPicker";
import type { BacklogItem } from "../types";
import type { RowCallbacks } from "./rowTypes";
import { VISIBLE_LABELS } from "./VISIBLE_LABELS";

export function RowProperties({ item, onUpdate }: { readonly item: BacklogItem; readonly onUpdate: RowCallbacks["onUpdate"] }) {
  const directory = useDirectory();
  const assignee = item.assignee === null ? null : directory.participants.find((participant) => participant.id === item.assignee?.id) ?? null;
  const labelColor = (label: BacklogItem["labels"][number]): string =>
    label.color !== "" ? label.color : directory.labels.find((entry) => entry.id === label.id)?.color ?? "var(--muted-foreground)";
  const extraLabels = item.labels.length - VISIBLE_LABELS;

  return (
    <>
      <td class="bl-cell bl-cell-labels" data-label="Labels">
        <LabelPicker
          align="end"
          value={item.labels.map((label) => label.name)}
          onChange={(names) => {
            const labels = names.map((name) => {
              const known = item.labels.find((label) => label.name.toLowerCase() === name.toLowerCase())
                ?? directory.labels.find((label) => label.name.toLowerCase() === name.toLowerCase());
              return { id: known?.id ?? -1, name, color: known?.color ?? "" };
            });
            onUpdate(item, { labels }, { labels: names });
          }}
          trigger={(props) => (
            <PropertyTrigger triggerProps={props} label={item.labels.length === 0 ? "Add labels" : `Labels: ${item.labels.map((label) => label.name).join(", ")}`} class={cn("bl-prop", item.labels.length === 0 && "bl-prop-empty")}>
              {item.labels.length === 0 ? <Icon name="tag" size={14} /> : (
                <span class="bl-labels">
                  {item.labels.slice(0, VISIBLE_LABELS).map((label) => (
                    <LabelBadge key={label.id} label={{ id: label.id, name: label.name, color: labelColor(label) }} />
                  ))}
                  {extraLabels > 0 ? <span class="bl-labels-more">+{extraLabels}</span> : null}
                </span>
              )}
            </PropertyTrigger>
          )}
        />
      </td>
      <td class="bl-cell bl-cell-due" data-label="Due">
        <DueDatePicker
          align="end"
          value={item.dueDate}
          onChange={(dueDate) => onUpdate(item, { dueDate }, { dueDate })}
          trigger={(props) => (
            <PropertyTrigger triggerProps={props} label={item.dueDate === null ? "Set due date" : `Due ${item.dueDate}`} class={cn("bl-prop", item.dueDate === null && "bl-prop-empty")}>
              {item.dueDate === null ? <Icon name="calendar" size={14} /> : <DueBadge date={item.dueDate} />}
            </PropertyTrigger>
          )}
        />
      </td>
      <td class="bl-cell bl-cell-estimate" data-label="Estimate">
        <EstimatePicker
          align="end"
          value={item.estimate}
          onChange={(estimate) => onUpdate(item, { estimate }, { estimate })}
          trigger={(props) => (
            <PropertyTrigger triggerProps={props} label={item.estimate === null ? "Set estimate" : `Estimate: ${item.estimate} points`} class={cn("bl-prop", item.estimate === null && "bl-prop-empty")}>
              {item.estimate === null ? <Icon name="target" size={14} /> : <EstimateBadge estimate={item.estimate} />}
            </PropertyTrigger>
          )}
        />
      </td>
      <td class="bl-cell bl-cell-icon" data-label="Priority">
        <PriorityPicker
          align="end"
          value={item.priority}
          onChange={(priority: Priority) => onUpdate(item, { priority }, { priority })}
          trigger={(props) => (
            <PropertyTrigger triggerProps={props} label={`Priority: ${PRIORITY_LABELS[item.priority]}`} class="bl-prop bl-prop-icon">
              <PriorityIcon priority={item.priority} />
            </PropertyTrigger>
          )}
        />
      </td>
      <td class="bl-cell bl-cell-icon" data-label="Status">
        <StatusPicker
          align="end"
          value={item.status}
          onChange={(status: WorkStatus) => onUpdate(item, { status }, { status })}
          trigger={(props) => (
            <PropertyTrigger triggerProps={props} label={`Status: ${STATUS_LABELS[item.status]}`} class="bl-prop bl-prop-icon">
              <StatusIcon status={item.status} />
            </PropertyTrigger>
          )}
        />
      </td>
      <td class="bl-cell bl-cell-icon" data-label="Assignee">
        <AssigneePicker
          align="end"
          value={item.assignee?.id ?? null}
          onChange={(assigneeId) => {
            const participant = assigneeId === null ? null : directory.participants.find((entry) => entry.id === assigneeId) ?? null;
            onUpdate(
              item,
              { assignee: participant === null ? null : { id: participant.id, name: participant.name, kind: participant.kind } },
              { assigneeId },
            );
          }}
          trigger={(props) => (
            <PropertyTrigger triggerProps={props} label={`Assignee: ${item.assignee?.name ?? "Unassigned"}`} class="bl-prop bl-prop-icon">
              {item.assignee === null
                ? <span class="ui-avatar ui-avatar-sm ui-avatar-empty"><Icon name="user" size={12} /></span>
                : <Avatar name={item.assignee.name} kind={item.assignee.kind} size="sm" {...(assignee !== null ? { color: assignee.avatarColor } : {})} />}
            </PropertyTrigger>
          )}
        />
      </td>
    </>
  );
}
