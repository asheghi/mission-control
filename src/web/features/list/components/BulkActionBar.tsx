import { useEffect } from "preact/hooks";
import type { Priority, WorkItemType, WorkStatus } from "../../../../domain/types";
import { WORK_ITEM_TYPE_LABELS } from "../../../../domain/types/WORK_ITEM_TYPE_LABELS";
import { formatDueDate } from "../../../lib/dates/formatDueDate";
import { useDirectory } from "../../../lib/directory/useDirectory";
import { Avatar } from "../../../ui/primitives/Avatar";
import { Button } from "../../../ui/primitives/Button";
import { Command } from "../../../ui/overlays/Command";
import { Icon } from "../../../ui/icons/Icon";
import { Kbd } from "../../../ui/primitives/Kbd";
import { PRIORITY_LABELS } from "../../../ui/work/priorityLabels";
import { PRIORITY_ORDER } from "../../../ui/work/priorityOrder";
import { PriorityIcon } from "../../../ui/work/PriorityIcon";
import { STATUS_LABELS } from "../../../ui/work/statusLabels";
import { STATUS_ORDER } from "../../../ui/work/statusOrder";
import { StatusIcon } from "../../../ui/work/StatusIcon";
import { TYPE_ORDER } from "../../../ui/work/typeOrder";
import { TypeIcon } from "../../../ui/work/TypeIcon";
import type { BulkPatch, ListState } from "../types";
import { BulkDueContent } from "./BulkDueContent";
import { BulkEstimateContent } from "./BulkEstimateContent";
import { BulkLabelsContent } from "./BulkLabelsContent";
import { BulkMenu } from "./BulkMenu";
import { commandItems } from "./commandItems";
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
