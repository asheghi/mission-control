import type { BacklogItem, BacklogItemPatch, BacklogMoveAction, BacklogState, BacklogTargets } from "../types";
import { BacklogRows } from "./BacklogRows";
import type { DragState, FocusKey } from "./rowTypes";
import { SkeletonRows } from "./SkeletonRows";

interface BacklogTableProps {
  readonly backlog: BacklogState;
  readonly targets: BacklogTargets;
  readonly levels: ReadonlyMap<number, number>;
  readonly dragging: DragState | null;
  readonly doneCounts: ReadonlyMap<number, number> | null;
  readonly onMove: (action: BacklogMoveAction, focus: FocusKey) => void;
  readonly onDragStateChange: (state: DragState | null) => void;
  readonly onUpdate: (item: BacklogItem, patch: BacklogItemPatch, wire: Record<string, unknown>) => void;
  readonly onDelete: (item: BacklogItem) => void;
}

/** The scrolling grid of rows; child rows are siblings of their parent in one tbody. */
export function BacklogTable({ backlog, targets, levels, dragging, doneCounts, onMove, onDragStateChange, onUpdate, onDelete }: BacklogTableProps) {
  return (
    <div
      class="backlog-table-scroller bl-scroller"
      role="region"
      aria-label="Backlog items"
      aria-busy={backlog.busy || backlog.loading}
    >
      <table class="backlog-table bl-table">
        <caption class="sr-only">Backlog items in priority order, with sub-items nested under their parent. Press Alt with an arrow key on a row to move it.</caption>
        <thead>
          <tr>
            <th scope="col">Item</th>
            <th scope="col">Labels</th>
            <th scope="col">Due</th>
            <th scope="col">Estimate</th>
            <th scope="col">Priority</th>
            <th scope="col">Status</th>
            <th scope="col">Assignee</th>
            <th scope="col">Actions</th>
          </tr>
        </thead>
        <tbody>
          {backlog.groups.map((group) => (
            <BacklogRows
              key={group.item.id}
              node={group}
              level={levels.get(group.item.id) ?? 1}
              expanded={backlog.expanded}
              targets={targets}
              dragging={dragging}
              busy={backlog.busy}
              optimisticId={backlog.optimisticId}
              doneCounts={doneCounts}
              onToggle={backlog.toggle}
              onMove={onMove}
              onRefuse={backlog.refuse}
              onDragStateChange={onDragStateChange}
              onUpdate={onUpdate}
              onDelete={onDelete}
            />
          ))}
          {backlog.loading && backlog.items.length === 0 ? <SkeletonRows /> : null}
        </tbody>
      </table>
    </div>
  );
}
