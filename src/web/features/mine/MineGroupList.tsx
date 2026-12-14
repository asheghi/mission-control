import type { WorkStatus } from "../../../domain/types";
import type { Directory } from "../../lib/directory/directoryTypes";
import { STATUS_LABELS } from "../../ui/work/statusLabels";
import { StatusIcon } from "../../ui/work/StatusIcon";
import type { MineGroup } from "./types";
import { MineRowItem } from "./MineRowItem";

export function MineGroupList({ groups, directory, onStatus }: { groups: readonly MineGroup[]; directory: Directory; onStatus: (id: number, status: WorkStatus) => void }) {
  return (
    <>
      {groups.map((group) => (
        <section key={group.status} class="mine-group" aria-labelledby={`mine-group-${group.status}`}>
          <h2 id={`mine-group-${group.status}`} class="mine-group-header">
            <StatusIcon status={group.status} />
            <span>{STATUS_LABELS[group.status]}</span>
            <span class="mine-group-count">{group.rows.length}</span>
          </h2>
          <ul class="mine-list">
            {group.rows.map((row) => <MineRowItem key={row.item.id} row={row} directory={directory} onStatus={onStatus} />)}
          </ul>
        </section>
      ))}
    </>
  );
}
