import { useDirectory } from "../../lib/directory/useDirectory";
import { Icon } from "../icons/Icon";
import { Avatar } from "../primitives/Avatar";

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
