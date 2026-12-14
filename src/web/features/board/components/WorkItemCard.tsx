import type { TargetedKeyboardEvent } from "preact";
import type { WorkStatus } from "../../../../domain/types";
import { WORK_ITEM_TYPE_LABELS } from "../../../../domain/types/WORK_ITEM_TYPE_LABELS";
import { useDirectory } from "../../../lib/directory/useDirectory";
import { DueBadge } from "../../../ui/work/DueBadge";
import { EstimateBadge } from "../../../ui/work/EstimateBadge";
import { Icon } from "../../../ui/icons/Icon";
import { LabelBadge } from "../../../ui/work/LabelBadge";
import { cn } from "../../../ui/primitives/cn";
import { clampedStatusTarget } from "../data/clampedStatusTarget";
import { normalizeCommentCount } from "../data/normalizeCommentCount";
import type { BoardFocusTarget, BoardItem } from "../types";
import { CardTop } from "./CardTop";
import type { UpdateItem } from "./types";

/** Labels drawn on a card before the rest collapse into "+N". */
const VISIBLE_LABELS = 3;

interface WorkItemCardProps {
  item: BoardItem;
  onMove: (id: number, status: WorkStatus, focusTarget?: BoardFocusTarget) => void;
  onUpdate: UpdateItem;
  onDragStart: (id: number) => void;
  onDragEnd: () => void;
  dragging: boolean;
  moving: boolean;
}

export function WorkItemCard({ item, onMove, onUpdate, onDragStart, onDragEnd, dragging, moving }: WorkItemCardProps) {
  const directory = useDirectory();
  const count = normalizeCommentCount(item.commentCount) ?? 0;
  const commentLabel = count === 1 ? "1 comment" : `${count} comments`;
  const assigneeLabel = item.assignee === null
    ? "Unassigned"
    : `Assigned to ${item.assignee.name}, ${item.assignee.kind}`;
  const typeLabel = WORK_ITEM_TYPE_LABELS[item.type];
  const metadataId = `board-item-${item.id}-metadata`;
  const labelColor = (id: number): string => directory.labels.find((label) => label.id === id)?.color ?? "var(--muted-foreground)";
  const extraLabels = item.labels.length - VISIBLE_LABELS;

  const onTitleKeyDown = (event: TargetedKeyboardEvent<HTMLAnchorElement>): void => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    const nextStatus = clampedStatusTarget(item.status, event.key === "ArrowLeft" ? -1 : 1);
    if (nextStatus === item.status) return;
    event.preventDefault();
    onMove(item.id, nextStatus, "title");
  };

  return (
    <article
      class={cn("board-card bd-card", dragging && "dragging", moving && "is-moving")}
      draggable
      data-id={String(item.id)}
      data-status={item.status}
      aria-busy={moving}
      onDragStart={(event) => {
        event.dataTransfer?.setData("text/plain", String(item.id));
        if (event.dataTransfer !== null) event.dataTransfer.effectAllowed = "move";
        onDragStart(item.id);
      }}
      onDragEnd={onDragEnd}
    >
      <CardTop item={item} onMove={onMove} onUpdate={onUpdate} />
      <a
        class="board-card-title"
        href={`#/item/${item.id}`}
        draggable={false}
        aria-describedby={metadataId}
        data-focus-target="title"
        onKeyDown={onTitleKeyDown}
      >
        {item.title}
      </a>
      <span class="sr-only" id={metadataId}>{typeLabel}. {commentLabel}. {assigneeLabel}.</span>
      {item.labels.length > 0 ? (
        <div class="bd-card-labels">
          {item.labels.slice(0, VISIBLE_LABELS).map((label) => (
            <LabelBadge key={label.id} label={{ id: label.id, name: label.name, color: labelColor(label.id) }} />
          ))}
          {extraLabels > 0 ? <span class="bd-card-more" title={item.labels.slice(VISIBLE_LABELS).map((label) => label.name).join(", ")}>+{extraLabels}</span> : null}
        </div>
      ) : null}
      {item.dueDate !== null || item.estimate !== null || count > 0 ? <div class="bd-card-foot">
        {item.dueDate !== null ? <DueBadge date={item.dueDate} done={item.status === "done"} /> : null}
        {item.estimate !== null ? <EstimateBadge estimate={item.estimate} /> : null}
        {count > 0 ? (
          <span class="bd-card-comments" title={commentLabel} aria-hidden="true">
            <Icon name="message" size={12} />{count}
          </span>
        ) : null}
      </div> : null}
    </article>
  );
}
