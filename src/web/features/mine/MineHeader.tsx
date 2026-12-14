import { openCreateItem } from "../../lib/bus/openCreateItem";
import { useDirectory } from "../../lib/directory/useDirectory";
import { Avatar } from "../../ui/primitives/Avatar";
import { Button } from "../../ui/primitives/Button";

export function MineHeader() {
  const me = useDirectory().me;
  return (
    <div class="page-header">
      <div class="page-header-title mine-heading">
        {me !== null ? <Avatar name={me.name} kind={me.kind} color={me.avatarColor} size="md" /> : null}
        <div>
          <h1>My work</h1>
          <p>{me !== null ? <>Assigned to or mentioning <strong>{me.name}</strong></> : "Items assigned to you or mentioning you"}</p>
        </div>
      </div>
      <div class="page-header-actions">
        <Button size="sm" icon="plus" onClick={() => openCreateItem(me !== null ? { assigneeId: me.id } : {})}>New item</Button>
      </div>
    </div>
  );
}
