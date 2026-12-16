import type { WorkStatus } from "../../../../domain/types";
import { openCreateItem } from "../../../lib/bus/openCreateItem";
import { Icon } from "../../../ui/icons/Icon";
import { Skeleton } from "../../../ui/primitives/Skeleton";
import { StatusIcon } from "../../../ui/work/StatusIcon";
import { cn } from "../../../ui/primitives/cn";
import { BOARD_COLUMN_LABELS } from "../boardColumnLabels";
import { validateInternalDragId } from "../data/validateInternalDragId";
import type { BoardFocusTarget, BoardItem } from "../types";
import { QuickAdd } from "./QuickAdd";
import type { UpdateItem } from "./types";
import { WorkItemCard } from "./WorkItemCard";

interface StatusColumnProps {
  status: WorkStatus;
  loading: boolean;
  items: readonly BoardItem[];
  /** Cards in this column before filters were applied. */
  totalCount: number;
  filtered: boolean;
  /** Done column only: older done items exist beyond the loaded ones. */
  more: boolean;
  onShowMore: () => void;
  movingItems: ReadonlySet<number>;
  quickAddBusy: boolean;
  draggingId: number | null;
  dropTarget: boolean;
  onMove: (id: number, status: WorkStatus, focusTarget?: BoardFocusTarget) => void;
  onUpdate: UpdateItem;
  onAdd: (status: WorkStatus, title: string) => Promise<boolean>;
  onDragStart: (id: number) => void;
  onDragEnd: () => void;
  onDropTarget: (status: WorkStatus | null) => void;
}

const SKELETON_CARDS: Readonly<Record<WorkStatus, number>> = { todo: 3, doing: 2, blocked: 1, done: 2 };

function ColumnHead({ status, count, loading, filtered, totalCount, more }: { status: WorkStatus; count: number; loading: boolean; filtered: boolean; totalCount: number; more: boolean }) {
  const titleId = `board-column-${status}-title`;
  const itemCount = count === 1 ? "1 item" : `${count} items`;
  return (
    <div class="bd-column-head">
      <h2 class="board-column-title" id={titleId}>
        <StatusIcon status={status} size={14} />
        <span class="bd-column-name">{BOARD_COLUMN_LABELS[status]}</span>
        <span class="count bd-column-count" aria-hidden="true">
          {loading ? "" : `${filtered ? `${count}/${totalCount}` : count}${more ? "+" : ""}`}
        </span>
        <span class="sr-only">{itemCount}</span>
      </h2>
      <button
        type="button"
        class="bd-icon-btn"
        aria-label={`New item in ${BOARD_COLUMN_LABELS[status]}`}
        title={`New item in ${BOARD_COLUMN_LABELS[status]}`}
        onClick={() => openCreateItem({ status })}
      >
        <Icon name="plus" size={15} />
      </button>
    </div>
  );
}

/** The done column holds only the most recent work; say so and offer the rest. */
function DoneFooter({ shown, more, onShowMore }: { shown: number; more: boolean; onShowMore: () => void }) {
  if (!more) return null;
  return (
    <div class="bd-done-footer">
      <span class="bd-done-note">{shown} most recent</span>
      <button type="button" class="bd-link-btn" onClick={onShowMore}>Show more</button>
      <a class="bd-link-btn" href="#/list?status=done">View all</a>
    </div>
  );
}

export function StatusColumn(props: StatusColumnProps) {
  const { status, items } = props;
  const columnId = `board-column-${status}`;

  return (
    <section
      id={columnId}
      aria-labelledby={`${columnId}-title`}
      class={cn("board-column bd-column", props.dropTarget && "drop-target")}
      data-status={status}
      onDragOver={(event) => {
        if (props.draggingId === null) return;
        event.preventDefault();
        if (event.dataTransfer !== null) event.dataTransfer.dropEffect = "move";
        props.onDropTarget(status);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) props.onDropTarget(null);
      }}
      onDrop={(event) => {
        const id = validateInternalDragId(event.dataTransfer?.getData("text/plain"), props.draggingId);
        props.onDropTarget(null);
        if (id === null) return;
        event.preventDefault();
        props.onMove(id, status);
      }}
    >
      <ColumnHead status={status} count={items.length} loading={props.loading} filtered={props.filtered} totalCount={props.totalCount} more={props.more} />
      <div class="board-cards bd-cards" data-status={status}>
        {props.loading ? Array.from({ length: SKELETON_CARDS[status] }, (_, index) => (
          <div class="board-card board-card-skeleton bd-card bd-card-skeleton" aria-hidden="true" key={index}>
            <div class="bd-card-top"><Skeleton class="bd-sk-chip" /><span class="bd-card-spacer" /><Skeleton class="bd-sk-dot" /></div>
            <Skeleton class="bd-sk-line" />
            <Skeleton class="bd-sk-line bd-sk-short" />
          </div>
        )) : items.length === 0 ? (
          <div class="bd-column-empty">
            {props.dropTarget ? "Drop here" : props.filtered && props.totalCount > 0 ? "No matching items" : "No items"}
          </div>
        ) : items.map((item) => (
          <WorkItemCard
            key={item.id}
            item={item}
            onMove={props.onMove}
            onUpdate={props.onUpdate}
            onDragStart={props.onDragStart}
            onDragEnd={props.onDragEnd}
            dragging={props.draggingId === item.id}
            moving={props.movingItems.has(item.id)}
          />
        ))}
      </div>
      {props.loading || status !== "done" ? null : <DoneFooter shown={props.totalCount} more={props.more} onShowMore={props.onShowMore} />}
      {props.loading ? null : <QuickAdd status={status} busy={props.quickAddBusy} onAdd={props.onAdd} />}
    </section>
  );
}
