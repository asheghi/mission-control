import type { JSX } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { Priority, WorkStatus } from "../../../domain/types";
import { WORK_ITEM_TYPE_LABELS } from "../../../domain/types";
import { openCreateItem } from "../../lib/bus";
import { useDirectory } from "../../lib/directory";
import {
  AssigneePicker,
  Avatar,
  Button,
  DueBadge,
  EstimateBadge,
  Icon,
  LabelBadge,
  PRIORITY_LABELS,
  PriorityIcon,
  PriorityPicker,
  PropertyTrigger,
  Skeleton,
  StatusIcon,
  TypeIcon,
  cn,
} from "../../ui";
import { clampedStatusTarget, isWorkStatus, normalizeCommentCount, validateInternalDragId } from "./data";
import { BOARD_COLUMN_LABELS, BOARD_STATUSES } from "./types";
import type { BoardFocusTarget, BoardItem, BoardItemPatch } from "./types";

/** Labels drawn on a card before the rest collapse into "+N". */
const VISIBLE_LABELS = 3;

type UpdateItem = (item: BoardItem, patch: BoardItemPatch, wire: Record<string, unknown>) => void;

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
  const participant = item.assignee === null ? null : directory.participants.find((entry) => entry.id === item.assignee?.id) ?? null;
  const labelColor = (id: number): string => directory.labels.find((label) => label.id === id)?.color ?? "var(--muted-foreground)";
  const extraLabels = item.labels.length - VISIBLE_LABELS;

  const onTitleKeyDown = (event: JSX.TargetedKeyboardEvent<HTMLAnchorElement>): void => {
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
      <div class="bd-card-top">
        <TypeIcon type={item.type} size={13} />
        <span class="bd-card-id">#{item.id}</span>
        <span class="bd-card-spacer" />
        <PriorityPicker
          align="end"
          value={item.priority}
          onChange={(priority: Priority) => onUpdate(item, { priority }, { priority })}
          trigger={(props) => (
            <PropertyTrigger triggerProps={props} label={`Priority: ${PRIORITY_LABELS[item.priority]}`} class="bd-card-prop">
              <PriorityIcon priority={item.priority} size={13} />
            </PropertyTrigger>
          )}
        />
        {/* The status control is a real <select> laid over the status glyph:
            the platform gives it keyboard, screen-reader, and touch behaviour,
            and it is the keyboard path for moving a card between columns. */}
        <span class="bd-status" title={`Status: ${BOARD_COLUMN_LABELS[item.status]}`}>
          <StatusIcon status={item.status} size={14} />
          <select
            aria-label={`Move #${item.id} to status`}
            value={item.status}
            data-focus-target="status"
            onChange={(event) => {
              const status: unknown = event.currentTarget.value;
              if (isWorkStatus(status) && status !== item.status) onMove(item.id, status, "status");
            }}
          >
            {BOARD_STATUSES.map((status) => <option value={status} key={status}>{BOARD_COLUMN_LABELS[status]}</option>)}
          </select>
        </span>
        <AssigneePicker
          align="end"
          value={item.assignee?.id ?? null}
          onChange={(assigneeId) => {
            const next = assigneeId === null ? null : directory.participants.find((entry) => entry.id === assigneeId) ?? null;
            onUpdate(item, { assignee: next === null ? null : { id: next.id, name: next.name, kind: next.kind } }, { assigneeId });
          }}
          trigger={(props) => (
            <PropertyTrigger triggerProps={props} label={`Assignee: ${item.assignee?.name ?? "Unassigned"}`} class={cn("bd-card-prop bd-card-assignee", item.assignee === null && "is-empty")}>
              {item.assignee === null
                ? <span class="ui-avatar ui-avatar-sm ui-avatar-empty"><Icon name="user" size={12} /></span>
                : <Avatar name={item.assignee.name} kind={item.assignee.kind} size="sm" {...(participant !== null ? { color: participant.avatarColor } : {})} />}
            </PropertyTrigger>
          )}
        />
      </div>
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

interface QuickAddProps {
  status: WorkStatus;
  busy: boolean;
  onAdd: (status: WorkStatus, title: string) => Promise<boolean>;
}

/** A quiet "Add item" row at the foot of a column that opens into a title field. */
export function QuickAdd({ status, busy, onAdd }: QuickAddProps) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const restoreFocusRef = useRef(false);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!busy && restoreFocusRef.current) {
      restoreFocusRef.current = false;
      inputRef.current?.focus();
    }
  }, [busy]);

  const submit = async (event: JSX.TargetedSubmitEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (busy || title.trim() === "") return;
    restoreFocusRef.current = true;
    if (await onAdd(status, title)) setTitle("");
  };

  const label = `Add item to ${BOARD_COLUMN_LABELS[status]}`;
  if (!open) {
    return (
      <button type="button" class="bd-add-row" onClick={() => setOpen(true)}>
        <Icon name="plus" size={14} />
        <span>Add item</span>
      </button>
    );
  }
  return (
    <form class="bd-quick-add" aria-busy={busy} onSubmit={submit}>
      <input
        ref={inputRef}
        type="text"
        name={`quick-add-${status}`}
        title={label}
        value={title}
        readOnly={busy}
        autoComplete="off"
        maxLength={256}
        placeholder={busy ? "Adding…" : "Title, then Enter"}
        aria-label={label}
        onInput={(event) => setTitle(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            setTitle("");
            setOpen(false);
          }
        }}
        onBlur={() => { if (title.trim() === "" && !busy) setOpen(false); }}
      />
      <Button type="submit" size="sm" loading={busy} disabled={busy || title.trim() === ""}>Add</Button>
    </form>
  );
}

interface StatusColumnProps {
  status: WorkStatus;
  loading: boolean;
  items: readonly BoardItem[];
  /** Cards in this column before filters were applied. */
  totalCount: number;
  filtered: boolean;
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

export function StatusColumn(props: StatusColumnProps) {
  const { status, items } = props;
  const columnId = `board-column-${status}`;
  const titleId = `${columnId}-title`;
  const itemCount = items.length === 1 ? "1 item" : `${items.length} items`;

  return (
    <section
      id={columnId}
      aria-labelledby={titleId}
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
      <div class="bd-column-head">
        <h2 class="board-column-title" id={titleId}>
          <StatusIcon status={status} size={14} />
          <span class="bd-column-name">{BOARD_COLUMN_LABELS[status]}</span>
          <span class="count bd-column-count" aria-hidden="true">
            {props.loading ? "" : props.filtered ? `${items.length}/${props.totalCount}` : items.length}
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
      {props.loading ? null : <QuickAdd status={status} busy={props.quickAddBusy} onAdd={props.onAdd} />}
    </section>
  );
}
