import type { Directory } from "../../../lib/directory/directoryTypes";
import { Avatar } from "../../../ui/primitives/Avatar";
import { Icon } from "../../../ui/icons/Icon";
import type { FacetOption } from "./types";

/** Me first, then Unassigned, then everyone else grouped into people and agents. */
export function assigneeOptions(directory: Directory): FacetOption[] {
  const me = directory.me;
  return [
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
}
