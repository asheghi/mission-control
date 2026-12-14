import { Avatar } from "../../../ui/primitives/Avatar";
import { Icon } from "../../../ui/icons/Icon";
import type { CommandItem } from "../../../ui/overlays/Command";
import type { Directory } from "../../../lib/directory/directoryTypes";
import { FilterMenu } from "./FilterMenu";
import type { AssigneeFilter } from "./types";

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
