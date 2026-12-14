import type { Priority, WorkStatus } from "../../../../domain/types";
import { useDirectory } from "../../../lib/directory/useDirectory";
import { AssigneePicker } from "../../../ui/work/AssigneePicker";
import { Avatar } from "../../../ui/primitives/Avatar";
import { Icon } from "../../../ui/icons/Icon";
import { PRIORITY_LABELS } from "../../../ui/work/priorityLabels";
import { PriorityIcon } from "../../../ui/work/PriorityIcon";
import { PriorityPicker } from "../../../ui/work/PriorityPicker";
import { PropertyTrigger } from "../../../ui/work/PropertyTrigger";
import { StatusIcon } from "../../../ui/work/StatusIcon";
import { TypeIcon } from "../../../ui/work/TypeIcon";
import { cn } from "../../../ui/primitives/cn";
import { BOARD_COLUMN_LABELS } from "../boardColumnLabels";
import { BOARD_STATUSES } from "../boardStatuses";
import { isWorkStatus } from "../data/isWorkStatus";
import type { BoardFocusTarget, BoardItem } from "../types";
import type { UpdateItem } from "./types";

interface CardTopProps {
  item: BoardItem;
  onMove: (id: number, status: WorkStatus, focusTarget?: BoardFocusTarget) => void;
  onUpdate: UpdateItem;
}

/** The card's header row: type, id, priority, status switcher, assignee. */
export function CardTop({ item, onMove, onUpdate }: CardTopProps) {
  const directory = useDirectory();
  const participant = item.assignee === null ? null : directory.participants.find((entry) => entry.id === item.assignee?.id) ?? null;
  return (
    <div class="bd-card-top">
      <TypeIcon type={item.type} size={13} />
      <span class="bd-card-id">#{item.id}</span>
      <span class="bd-card-spacer" />
      <PriorityPicker
        align="end"
        value={item.priority}
        onChange={(priority: Priority) => onUpdate(item, { priority }, { priority })}
        trigger={(props) => (
          <PropertyTrigger triggerProps={props} label={`Priority: ${PRIORITY_LABELS[item.priority]}`} class="bd-card-prop">
            <PriorityIcon priority={item.priority} size={13} />
          </PropertyTrigger>
        )}
      />
      {/* The status control is a real <select> laid over the status glyph:
          the platform gives it keyboard, screen-reader, and touch behaviour,
          and it is the keyboard path for moving a card between columns. */}
      <span class="bd-status" title={`Status: ${BOARD_COLUMN_LABELS[item.status]}`}>
        <StatusIcon status={item.status} size={14} />
        <select
          aria-label={`Move #${item.id} to status`}
          value={item.status}
          data-focus-target="status"
          onChange={(event) => {
            const status: unknown = event.currentTarget.value;
            if (isWorkStatus(status) && status !== item.status) onMove(item.id, status, "status");
          }}
        >
          {BOARD_STATUSES.map((status) => <option value={status} key={status}>{BOARD_COLUMN_LABELS[status]}</option>)}
        </select>
      </span>
      <AssigneePicker
        align="end"
        value={item.assignee?.id ?? null}
        onChange={(assigneeId) => {
          const next = assigneeId === null ? null : directory.participants.find((entry) => entry.id === assigneeId) ?? null;
          onUpdate(item, { assignee: next === null ? null : { id: next.id, name: next.name, kind: next.kind } }, { assigneeId });
        }}
        trigger={(props) => (
          <PropertyTrigger triggerProps={props} label={`Assignee: ${item.assignee?.name ?? "Unassigned"}`} class={cn("bd-card-prop bd-card-assignee", item.assignee === null && "is-empty")}>
            {item.assignee === null
              ? <span class="ui-avatar ui-avatar-sm ui-avatar-empty"><Icon name="user" size={12} /></span>
              : <Avatar name={item.assignee.name} kind={item.assignee.kind} size="sm" {...(participant !== null ? { color: participant.avatarColor } : {})} />}
          </PropertyTrigger>
        )}
      />
    </div>
  );
}
