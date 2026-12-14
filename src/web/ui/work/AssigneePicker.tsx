import { useDirectory } from "../../lib/directory/useDirectory";
import { Icon } from "../icons/Icon";
import { Command, type CommandItem } from "../overlays/Command";
import { Popover } from "../overlays/Popover";
import { Avatar } from "../primitives/Avatar";
import { AssigneeLabel } from "./AssigneeLabel";
import type { PickerProps } from "./pickerTypes";
import { PropertyTrigger } from "./PropertyTrigger";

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
