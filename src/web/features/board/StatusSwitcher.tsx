import type { WorkStatus } from "../../../domain/types";
import { StatusIcon } from "../../ui/work/StatusIcon";
import { cn } from "../../ui/primitives/cn";
import { BOARD_COLUMN_LABELS } from "./boardColumnLabels";
import { BOARD_STATUSES } from "./boardStatuses";
import type { BoardItem } from "./types";

/** Narrow-screen tab strip that picks which single column is shown. */
export function StatusSwitcher({ items, active, onSelect }: { items: readonly BoardItem[]; active: WorkStatus; onSelect: (status: WorkStatus) => void }) {
  return (
    <div class="board-status-switcher bd-switcher" role="group" aria-label="Show work by status">
      {BOARD_STATUSES.map((status) => {
        const count = items.filter((item) => item.status === status).length;
        return (
          <button
            type="button"
            class={cn("board-status-button bd-switch", active === status && "is-active")}
            data-status={status}
            aria-pressed={active === status}
            onClick={() => onSelect(status)}
            key={status}
          >
            {BOARD_COLUMN_LABELS[status]}
            <StatusIcon status={status} size={12} />
            <span class="count" aria-label={`${count} items`}>{count}</span>
          </button>
        );
      })}
    </div>
  );
}
