import type { TargetedMouseEvent } from "preact";
import type { WorkStatus } from "../../../domain/types";
import type { Directory } from "../../lib/directory/directoryTypes";
import { Badge } from "../../ui/primitives/Badge";
import { cn } from "../../ui/primitives/cn";
import { DueBadge } from "../../ui/work/DueBadge";
import { LabelBadge } from "../../ui/work/LabelBadge";
import { PRIORITY_LABELS } from "../../ui/work/priorityLabels";
import { PriorityIcon } from "../../ui/work/PriorityIcon";
import { PropertyTrigger } from "../../ui/work/PropertyTrigger";
import { STATUS_LABELS } from "../../ui/work/statusLabels";
import { StatusIcon } from "../../ui/work/StatusIcon";
import { StatusPicker } from "../../ui/work/StatusPicker";
import { TypeIcon } from "../../ui/work/TypeIcon";
import type { MineRow } from "./types";

export function MineRowItem({ row, directory, onStatus }: { row: MineRow; directory: Directory; onStatus: (id: number, status: WorkStatus) => void }) {
  const { item } = row;
  const href = `#/item/${item.id}`;
  const done = item.status === "done";
  const onClick = (event: TargetedMouseEvent<HTMLLIElement>): void => {
    const target = event.target as HTMLElement;
    if (target.closest("a, button, input, .ui-popover") !== null) return;
    if (window.getSelection()?.toString()) return;
    location.hash = href;
  };
  return (
    <li class={cn("mine-row", done && "is-done")} data-id={String(item.id)} onClick={onClick}>
      <StatusPicker
        value={item.status}
        onChange={(status) => onStatus(item.id, status)}
        trigger={(props) => (
          <PropertyTrigger triggerProps={props} label={`Status: ${STATUS_LABELS[item.status]}. Change status`} class="mine-status-trigger">
            <StatusIcon status={item.status} size={15} />
          </PropertyTrigger>
        )}
      />
      <TypeIcon type={item.type} />
      <span class="mine-id">{item.id}</span>
      <a class="mine-title" href={href}>{item.title}</a>
      <span class="mine-reasons">
        {row.assigned ? <Badge tone="neutral" icon="user" class="mine-reason">Assigned</Badge> : null}
        {row.mentioned ? <Badge tone="info" icon="message" class="mine-reason">Mentioned</Badge> : null}
      </span>
      <span class="mine-meta">
        {item.labels.length > 0 ? (
          <span class="mine-labels">
            {item.labels.slice(0, 2).map((label) => (
              <LabelBadge key={label.id} label={{ id: label.id, name: label.name, color: directory.labels.find((entry) => entry.id === label.id)?.color ?? "var(--muted-foreground)" }} />
            ))}
            {item.labels.length > 2 ? <span class="mine-more">+{item.labels.length - 2}</span> : null}
          </span>
        ) : null}
        {item.dueDate !== null ? <DueBadge date={item.dueDate} done={done} /> : null}
        <span class="mine-priority" title={`Priority: ${PRIORITY_LABELS[item.priority]} (P${item.priority})`}>
          <PriorityIcon priority={item.priority} />
          <span class="sr-only">Priority {PRIORITY_LABELS[item.priority]}</span>
        </span>
      </span>
    </li>
  );
}
