import { useCallback, useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { JSX } from "preact";
import { WORK_ITEM_TYPE_LABELS } from "../../../domain/types";
import type { Priority, WorkStatus } from "../../../domain/types";
import * as api from "../../api.js";
import { isTerminalAuthError } from "../../public-errors.js";
import { openCreateItem } from "../../lib/bus";
import { useDirectory } from "../../lib/directory";
import {
  AssigneePicker,
  Avatar,
  Button,
  DropdownMenu,
  DueBadge,
  DueDatePicker,
  EmptyState,
  EstimateBadge,
  EstimatePicker,
  Icon,
  LabelBadge,
  LabelPicker,
  PRIORITY_LABELS,
  PriorityIcon,
  PriorityPicker,
  PropertyTrigger,
  STATUS_LABELS,
  Skeleton,
  StatusIcon,
  StatusPicker,
  TypeIcon,
  TypePicker,
  cn,
  toast,
  useConfirm,
} from "../../ui";
import type { IconName, MenuEntry } from "../../ui";
import { useBacklog } from "./hooks";
import type { BacklogApi } from "./hooks";
import {
  backlogDropTarget,
  backlogItemLabel,
  backlogMoveDirectionReason,
  backlogMoveActions,
  backlogMoveTargets,
  backlogLevels,
  displayLevel,
  dropRefusalMessage,
  isDroppableRow,
} from "./moves";
import type { BacklogMoveDirection } from "./moves";
import type { BacklogGroup, BacklogItem, BacklogItemPatch, BacklogMoveAction, BacklogTargets, BacklogViewProps } from "./types";

/** Item, Labels, Due, Estimate, Priority, Status, Assignee, Actions. */
const COLUMN_COUNT = 8;

/** Labels drawn in a row before the rest collapse into "+N". */
const VISIBLE_LABELS = 2;

/**
 * The backlog endpoints, narrowed from the shared client. The view owns the one
 * API import for this feature; the hook takes these as arguments so its state
 * logic stays independent of how the requests are actually made.
 */
const backlogApi: BacklogApi = {
  listBacklog: () => api.listBacklog(),
  createItem: (input) => api.createItem(input),
  reorderItem: (id, input) => api.reorderItem(id, input),
};

/** Alt+Arrow → move direction; the same gestures the row menu advertises. */
const KEY_DIRECTIONS: Readonly<Record<string, BacklogMoveDirection>> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowRight: "indent",
  ArrowLeft: "outdent",
};

function subTaskCount(count: number): string {
  return `${count} ${count === 1 ? "sub-item" : "sub-items"}`;
}

function errorMessage(caught: unknown): string | undefined {
  return caught instanceof Error && caught.message !== "" ? caught.message : undefined;
}

/**
 * DOM id of one row. Child rows carry it because they are the regions their
 * parent's disclosure toggle names in `aria-controls`: the rows exist only
 * while the parent is expanded, which is exactly when they exist to be
 * controlled.
 */
function backlogRowDomId(id: number): string {
  return `backlog-children-${id}`;
}

interface DragState {
  readonly itemId: number;
  /** Row the pointer is over, and whether it would nest inside it. */
  readonly rowId: number | null;
  readonly nested: boolean;
}

/** Which control in a row should hold focus once a move re-renders it. */
type FocusKey = "menu" | "title" | "handle";

/**
 * Done children per parent. The backlog read is open work only, so progress
 * ("2 of 5 done") needs the finished items too; they are read separately and
 * best-effort — a failure only hides the ring, it never blocks the backlog.
 */
const DONE_PAGE_LIMIT = 100;
const DONE_MAX_PAGES = 10;

function useDoneChildCounts(refreshGeneration: number): ReadonlyMap<number, number> | null {
  const [counts, setCounts] = useState<ReadonlyMap<number, number> | null>(null);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const next = new Map<number, number>();
      let cursor: string | null = null;
      try {
        for (let page = 0; page < DONE_MAX_PAGES; page += 1) {
          const response = await api.listItems({ status: "done", limit: DONE_PAGE_LIMIT, ...(cursor !== null ? { cursor } : {}) }) as {
            data?: unknown;
            meta?: { nextCursor?: unknown };
          };
          if (!Array.isArray(response.data)) return;
          for (const entry of response.data as Array<{ parentId?: unknown }>) {
            if (typeof entry.parentId === "number") next.set(entry.parentId, (next.get(entry.parentId) ?? 0) + 1);
          }
          const nextCursor = response.meta?.nextCursor;
          if (typeof nextCursor !== "string" || nextCursor === "") break;
          cursor = nextCursor;
        }
        if (!cancelled) setCounts(next);
      } catch {
        // Progress is decoration on top of the backlog; the backlog's own read
        // reports authentication and network failures.
      }
    })();
    return () => { cancelled = true; };
  }, [refreshGeneration]);
  return counts;
}

function ProgressRing({ done, total }: { done: number; total: number }) {
  const radius = 5;
  const circumference = 2 * Math.PI * radius;
  const fraction = total === 0 ? 0 : done / total;
  return (
    <span class={cn("bl-progress", done === total && total > 0 && "is-complete")} title={`${done} of ${total} sub-items done`}>
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
        <circle cx="7" cy="7" r={radius} fill="none" stroke="currentColor" stroke-opacity="0.25" stroke-width="2" />
        <circle
          cx="7"
          cy="7"
          r={radius}
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-dasharray={`${circumference * fraction} ${circumference}`}
          transform="rotate(-90 7 7)"
        />
      </svg>
      <span class="sr-only">{done} of {total} sub-items done</span>
      <span aria-hidden="true">{done}/{total}</span>
    </span>
  );
}

interface RowCallbacks {
  readonly onToggle: (id: number) => void;
  readonly onMove: (action: BacklogMoveAction, focus: FocusKey) => void;
  /** Reports a move the view refuses locally, so the reason is announced. */
  readonly onRefuse: (itemId: number, message: string) => void;
  readonly onDragStateChange: (state: DragState | null) => void;
  readonly onUpdate: (item: BacklogItem, patch: BacklogItemPatch, wire: Record<string, unknown>) => void;
  readonly onDelete: (item: BacklogItem) => void;
}

interface BacklogRowsProps extends RowCallbacks {
  readonly node: BacklogGroup;
  readonly level: number;
  readonly expanded: ReadonlySet<number>;
  readonly targets: BacklogTargets;
  readonly dragging: DragState | null;
  readonly busy: boolean;
  readonly optimisticId: number | null;
  readonly doneCounts: ReadonlyMap<number, number> | null;
}

function RowMenu({ item, actions, hasChildren, busy, onMove, onDelete }: {
  readonly item: BacklogItem;
  readonly actions: readonly BacklogMoveAction[];
  readonly hasChildren: boolean;
  readonly busy: boolean;
  readonly onMove: (action: BacklogMoveAction, focus: FocusKey) => void;
  readonly onDelete: (item: BacklogItem) => void;
}) {
  const moveEntry = (id: string, label: string, icon: IconName, shortcut?: string): MenuEntry => {
    const available = actions.find((action) => action.id === id);
    return {
      label,
      icon,
      ...(shortcut !== undefined ? { shortcut } : {}),
      disabled: busy || available === undefined,
      onSelect: () => { if (available !== undefined) onMove(available, "menu"); },
    };
  };
  const root = actions.find((action) => action.id === "root");
  const items: MenuEntry[] = [
    { label: "Open", icon: "externalLink", onSelect: () => { location.hash = `#/item/${item.id}`; } },
    { label: "Add sub-item", icon: "plus", onSelect: () => openCreateItem({ parentId: item.id }) },
    { kind: "separator" },
    moveEntry("up", "Move up", "arrowUp", "Alt ↑"),
    moveEntry("down", "Move down", "arrowDown", "Alt ↓"),
    moveEntry("indent", "Indent", "cornerDownRight", "Alt →"),
    moveEntry("outdent", "Outdent", "chevronLeft", "Alt ←"),
    ...(root !== undefined ? [{ label: "Move to top level", icon: "arrowUp", disabled: busy, onSelect: () => onMove(root, "menu") } satisfies MenuEntry] : []),
    { kind: "separator" },
    {
      label: hasChildren ? "Delete (has sub-items)" : "Delete",
      icon: "trash",
      destructive: true,
      disabled: hasChildren,
      onSelect: () => onDelete(item),
    },
  ];
  return (
    <DropdownMenu
      items={items}
      width={220}
      trigger={(props) => {
        const { ref, ...rest } = props;
        return (
          <button
            type="button"
            ref={ref as (element: HTMLButtonElement | null) => void}
            class="bl-icon-btn bl-row-menu"
            data-focus-key="menu"
            aria-label={`Actions for ${backlogItemLabel(item)}`}
            title="Actions"
            {...rest}
          >
            <Icon name="more" size={16} />
          </button>
        );
      }}
    />
  );
}

function RowProperties({ item, onUpdate }: { readonly item: BacklogItem; readonly onUpdate: RowCallbacks["onUpdate"] }) {
  const directory = useDirectory();
  const assignee = item.assignee === null ? null : directory.participants.find((participant) => participant.id === item.assignee?.id) ?? null;
  const labelColor = (label: BacklogItem["labels"][number]): string =>
    label.color !== "" ? label.color : directory.labels.find((entry) => entry.id === label.id)?.color ?? "var(--muted-foreground)";
  const extraLabels = item.labels.length - VISIBLE_LABELS;

  return (
    <>
      <td class="bl-cell bl-cell-labels" data-label="Labels">
        <LabelPicker
          align="end"
          value={item.labels.map((label) => label.name)}
          onChange={(names) => {
            const labels = names.map((name) => {
              const known = item.labels.find((label) => label.name.toLowerCase() === name.toLowerCase())
                ?? directory.labels.find((label) => label.name.toLowerCase() === name.toLowerCase());
              return { id: known?.id ?? -1, name, color: known?.color ?? "" };
            });
            onUpdate(item, { labels }, { labels: names });
          }}
          trigger={(props) => (
            <PropertyTrigger triggerProps={props} label={item.labels.length === 0 ? "Add labels" : `Labels: ${item.labels.map((label) => label.name).join(", ")}`} class={cn("bl-prop", item.labels.length === 0 && "bl-prop-empty")}>
              {item.labels.length === 0 ? <Icon name="tag" size={14} /> : (
                <span class="bl-labels">
                  {item.labels.slice(0, VISIBLE_LABELS).map((label) => (
                    <LabelBadge key={label.id} label={{ id: label.id, name: label.name, color: labelColor(label) }} />
                  ))}
                  {extraLabels > 0 ? <span class="bl-labels-more">+{extraLabels}</span> : null}
                </span>
              )}
            </PropertyTrigger>
          )}
        />
      </td>
      <td class="bl-cell bl-cell-due" data-label="Due">
        <DueDatePicker
          align="end"
          value={item.dueDate}
          onChange={(dueDate) => onUpdate(item, { dueDate }, { dueDate })}
          trigger={(props) => (
            <PropertyTrigger triggerProps={props} label={item.dueDate === null ? "Set due date" : `Due ${item.dueDate}`} class={cn("bl-prop", item.dueDate === null && "bl-prop-empty")}>
              {item.dueDate === null ? <Icon name="calendar" size={14} /> : <DueBadge date={item.dueDate} />}
            </PropertyTrigger>
          )}
        />
      </td>
      <td class="bl-cell bl-cell-estimate" data-label="Estimate">
        <EstimatePicker
          align="end"
          value={item.estimate}
          onChange={(estimate) => onUpdate(item, { estimate }, { estimate })}
          trigger={(props) => (
            <PropertyTrigger triggerProps={props} label={item.estimate === null ? "Set estimate" : `Estimate: ${item.estimate} points`} class={cn("bl-prop", item.estimate === null && "bl-prop-empty")}>
              {item.estimate === null ? <Icon name="target" size={14} /> : <EstimateBadge estimate={item.estimate} />}
            </PropertyTrigger>
          )}
        />
      </td>
      <td class="bl-cell bl-cell-icon" data-label="Priority">
        <PriorityPicker
          align="end"
          value={item.priority}
          onChange={(priority: Priority) => onUpdate(item, { priority }, { priority })}
          trigger={(props) => (
            <PropertyTrigger triggerProps={props} label={`Priority: ${PRIORITY_LABELS[item.priority]}`} class="bl-prop bl-prop-icon">
              <PriorityIcon priority={item.priority} />
            </PropertyTrigger>
          )}
        />
      </td>
      <td class="bl-cell bl-cell-icon" data-label="Status">
        <StatusPicker
          align="end"
          value={item.status}
          onChange={(status: WorkStatus) => onUpdate(item, { status }, { status })}
          trigger={(props) => (
            <PropertyTrigger triggerProps={props} label={`Status: ${STATUS_LABELS[item.status]}`} class="bl-prop bl-prop-icon">
              <StatusIcon status={item.status} />
            </PropertyTrigger>
          )}
        />
      </td>
      <td class="bl-cell bl-cell-icon" data-label="Assignee">
        <AssigneePicker
          align="end"
          value={item.assignee?.id ?? null}
          onChange={(assigneeId) => {
            const participant = assigneeId === null ? null : directory.participants.find((entry) => entry.id === assigneeId) ?? null;
            onUpdate(
              item,
              { assignee: participant === null ? null : { id: participant.id, name: participant.name, kind: participant.kind } },
              { assigneeId },
            );
          }}
          trigger={(props) => (
            <PropertyTrigger triggerProps={props} label={`Assignee: ${item.assignee?.name ?? "Unassigned"}`} class="bl-prop bl-prop-icon">
              {item.assignee === null
                ? <span class="ui-avatar ui-avatar-sm ui-avatar-empty"><Icon name="user" size={12} /></span>
                : <Avatar name={item.assignee.name} kind={item.assignee.kind} size="sm" {...(assignee !== null ? { color: assignee.avatarColor } : {})} />}
            </PropertyTrigger>
          )}
        />
      </td>
    </>
  );
}

function BacklogRows(props: BacklogRowsProps) {
  const { node, level, expanded, targets, dragging, busy, optimisticId, doneCounts, onToggle, onMove, onRefuse, onDragStateChange } = props;
  const { item, children } = node;
  const hasChildren = children.length > 0;
  const isExpanded = hasChildren && expanded.has(item.id);
  const actions = backlogMoveActions(targets, item);
  const depth = displayLevel(level);
  const isDragging = dragging?.itemId === item.id;
  const isDropRow = dragging !== null && dragging.rowId === item.id && isDroppableRow(targets, dragging.itemId, item.id);
  const rowRef = useRef<HTMLTableRowElement>(null);
  const done = doneCounts?.get(item.id) ?? 0;
  const total = children.length + done;

  /** Decide, from the pointer's position in the row, whether to nest or insert. */
  const dropMode = useCallback((event: JSX.TargetedDragEvent<HTMLTableRowElement>): boolean => {
    const box = rowRef.current?.getBoundingClientRect();
    if (box === undefined || box.height === 0) return false;
    // The lower part of the row means "into this item", the upper part means
    // "before this item" — one row, two zones, as in a file tree.
    return event.clientY > box.top + box.height / 2;
  }, []);

  /** Alt+Arrow moves the row from anywhere inside it, outside open popovers. */
  const onKeyDown = (event: JSX.TargetedKeyboardEvent<HTMLTableRowElement>): void => {
    if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const direction = KEY_DIRECTIONS[event.key];
    if (direction === undefined) return;
    const target = event.target as HTMLElement;
    if (target.closest(".ui-popover") !== null) return;
    event.preventDefault();
    const action = actions.find((candidate) => candidate.id === direction);
    if (action === undefined) {
      onRefuse(item.id, `${backlogMoveDirectionReason(targets, item, direction)}.`);
      return;
    }
    if (busy) return;
    const key = target.dataset.focusKey;
    onMove(action, key === "menu" || key === "handle" ? key : "title");
  };

  return (
    <>
      <tr
        ref={rowRef}
        id={level > 1 ? backlogRowDomId(item.id) : undefined}
        class={cn(
          "bl-row",
          level === 1 ? "backlog-root-row" : "backlog-child-row",
          isDragging && "backlog-dragging",
          isDropRow && (dragging.nested ? "backdrop-into" : "backdrop-before"),
          optimisticId === item.id && "backlog-optimistic",
        )}
        aria-level={level}
        data-row-id={String(item.id)}
        onKeyDown={onKeyDown}
        onDragOver={(event) => {
          if (dragging === null || !isDroppableRow(targets, dragging.itemId, item.id)) return;
          event.preventDefault();
          if (event.dataTransfer !== null) event.dataTransfer.dropEffect = "move";
          const nested = dropMode(event);
          if (dragging.rowId === item.id && dragging.nested === nested) return;
          onDragStateChange({ itemId: dragging.itemId, rowId: item.id, nested });
        }}
        onDragLeave={() => {
          if (dragging?.rowId === item.id) onDragStateChange({ itemId: dragging.itemId, rowId: null, nested: false });
        }}
        onDrop={(event) => {
          if (dragging === null) return;
          const sourceId = dragging.itemId;
          const nested = dropMode(event);
          event.preventDefault();
          onDragStateChange(null);
          const source = targets.byId.get(sourceId);
          const drop = backlogDropTarget(targets, sourceId, item.id, nested);
          if (source === undefined) return;
          if (drop === null) {
            // A row cannot be dropped onto itself or into its own subtree. The
            // drag simply ends, and saying so beats a row that snaps back with
            // no explanation.
            onRefuse(sourceId, `Cannot drop ${backlogItemLabel(source)} onto ${backlogItemLabel(item)}: an item cannot be moved inside itself.`);
            return;
          }
          const action = backlogInsertAction(targets, source, drop.parentId, drop.beforeId);
          if (action === null) {
            // The drop was legal to attempt but the row may not go there — most
            // importantly a Task dropped at the top level. The reason comes from
            // one place, so the pointer and keyboard paths cannot drift into
            // telling the user different things.
            onRefuse(source.id, dropRefusalMessage(source, drop.parentId));
            return;
          }
          onMove(action, "handle");
        }}
      >
        <td class="backlog-item-cell bl-cell-main" data-label="Item">
          <div class="backlog-item-title bl-main">
            {/* The handle is a focusable, labelled control rather than a
                decorative grip: dragging is one way to move a row, and the row
                menu and Alt+Arrow keys are the other. */}
            <span
              class="backlog-drag-handle bl-handle"
              role="button"
              tabIndex={0}
              draggable
              data-focus-key="handle"
              aria-label={`Drag ${backlogItemLabel(item)} to reorder it, or press Alt and an arrow key`}
              title="Drag to reorder · Alt+↑↓ to move · Alt+←→ to outdent/indent"
              onDragStart={(event) => {
                event.dataTransfer?.setData("text/plain", String(item.id));
                if (event.dataTransfer !== null) event.dataTransfer.effectAllowed = "move";
                onDragStateChange({ itemId: item.id, rowId: null, nested: false });
              }}
              onDragEnd={() => onDragStateChange(null)}
              onKeyDown={(event) => {
                if (event.key !== "Enter" && event.key !== " ") return;
                event.preventDefault();
                // Enter on the handle opens the row's menu, where every move is
                // listed with its keyboard shortcut.
                rowRef.current?.querySelector<HTMLButtonElement>(".bl-row-menu")?.click();
              }}
            >
              <Icon name="grip" size={14} />
            </span>
            {Array.from({ length: depth - 1 }, (_, index) => <span class="bl-indent" key={index} aria-hidden="true" />)}
            {hasChildren ? (
              <button
                class="backlog-toggle bl-toggle"
                type="button"
                aria-expanded={isExpanded}
                /* Names the rows this disclosure reveals — one id per direct
                   child, since each row is its own region once the tree is a
                   flat list of sibling rows. */
                aria-controls={isExpanded ? children.map((child) => backlogRowDomId(child.item.id)).join(" ") : undefined}
                aria-label={`${isExpanded ? "Collapse" : "Expand"} ${item.title} (${subTaskCount(children.length)})`}
                onClick={() => onToggle(item.id)}
              >
                <Icon name="chevronRight" size={14} />
              </button>
            ) : <span class="bl-toggle-spacer" aria-hidden="true" />}
            <TypeIcon type={item.type} />
            <span class="bl-id">#{item.id}</span>
            <a class="bl-title" href={`#/item/${item.id}`} data-focus-key="title" title={item.title}>{item.title}</a>
            {doneCounts !== null && total > 0 ? <ProgressRing done={done} total={total} /> : hasChildren ? (
              <span class="bl-child-count" title={subTaskCount(children.length)} aria-hidden="true">
                <Icon name="layers" size={12} />{children.length}
              </span>
            ) : null}
            {item.commentCount > 0 ? (
              <span class="bl-comments" title={`${item.commentCount} comment${item.commentCount === 1 ? "" : "s"}`}>
                <Icon name="message" size={12} />{item.commentCount}
              </span>
            ) : null}
            <span class="sr-only">{WORK_ITEM_TYPE_LABELS[item.type]}, {STATUS_LABELS[item.status]}, priority {PRIORITY_LABELS[item.priority]}</span>
          </div>
        </td>
        <RowProperties item={item} onUpdate={props.onUpdate} />
        <td class="bl-cell bl-cell-icon bl-cell-actions" data-label="Actions">
          <RowMenu item={item} actions={actions} hasChildren={hasChildren} busy={busy} onMove={onMove} onDelete={props.onDelete} />
        </td>
      </tr>
      {/* Child rows are plain siblings of their parent inside the one
          <tbody>. A <tbody> nested inside a <tbody> is invalid HTML, and
          browsers lay such a group's rows out with their own column widths —
          which is how the child rows once ended up as a misaligned sub-table
          instead of rows of the one shared grid. */}
      {isExpanded ? children.map((child) => (
        <BacklogRows key={child.item.id} {...props} node={child} level={level + 1} />
      )) : null}
    </>
  );
}

/** Build a validated move for a resolved drop, reusing the keyboard path's rules. */
function backlogInsertAction(
  targets: BacklogTargets,
  item: BacklogItem,
  parentId: number | null,
  beforeId: number | null,
): BacklogMoveAction | null {
  return backlogMoveActions(targets, item).find((action) => action.move.parentId === parentId && action.move.beforeId === beforeId)
    ?? describeDrop(targets, item, parentId, beforeId);
}

/** Wording for a drop that no keyboard action happens to describe. */
function describeDrop(
  targets: BacklogTargets,
  item: BacklogItem,
  parentId: number | null,
  beforeId: number | null,
): BacklogMoveAction | null {
  if (item.type === "task" && parentId === null) return null;
  const anchor = beforeId === null ? null : targets.byId.get(beforeId) ?? null;
  if (beforeId !== null && anchor === null) return null;
  const parent = parentId === null ? null : targets.byId.get(parentId) ?? null;
  if (parentId !== null && parent === null) return null;
  return {
    id: "drop",
    label: anchor === null
      ? `Moved ${backlogItemLabel(item)} into ${parent === null ? "the top level" : backlogItemLabel(parent)}.`
      : `Moved ${backlogItemLabel(item)} before ${backlogItemLabel(anchor)}.`,
    move: {
      itemId: item.id,
      parentId,
      beforeId,
      announcement: anchor === null
        ? `Moved ${backlogItemLabel(item)} to the end of ${parent === null ? "the top level" : `the children of ${backlogItemLabel(parent)}`}.`
        : `Moved ${backlogItemLabel(item)} before ${backlogItemLabel(anchor)}.`,
    },
    focusRowId: item.id,
  };
}

function SkeletonRows() {
  return (
    <>
      {[62, 48, 71, 39, 55, 66, 44].map((width, index) => (
        <tr class="bl-row bl-skeleton-row" key={index} aria-hidden="true">
          <td class="bl-cell-main" colSpan={COLUMN_COUNT}>
            <div class="bl-skeleton">
              <Skeleton class="bl-skeleton-icon" />
              <Skeleton class="bl-skeleton-id" />
              <Skeleton style={`width:${width}%`} />
              <span class="bl-skeleton-spacer" />
              <Skeleton class="bl-skeleton-icon" />
              <Skeleton class="bl-skeleton-icon" />
              <Skeleton class="bl-skeleton-avatar" />
            </div>
          </td>
        </tr>
      ))}
    </>
  );
}

export function BacklogView(props: BacklogViewProps) {
  const backlog = useBacklog(backlogApi, props);
  const doneCounts = useDoneChildCounts(props.refreshGeneration);
  const [confirm, confirmDialog] = useConfirm();
  const [draft, setDraft] = useState("");
  const [dragging, setDragging] = useState<DragState | null>(null);
  const pendingFocusRef = useRef<{ readonly rowId: number; readonly key: FocusKey } | null>(null);
  const authFailureRef = useRef(props.onAuthenticationFailure);
  authFailureRef.current = props.onAuthenticationFailure;

  // Rows the user can currently see: a collapsed parent's children are still
  // loaded, but they are not rows on screen, so they are not drop or step
  // targets either.
  const visible = useMemo(() => {
    const ids = new Set<number>();
    const walk = (nodes: readonly BacklogGroup[]): void => {
      for (const node of nodes) {
        ids.add(node.item.id);
        if (node.children.length > 0 && backlog.expanded.has(node.item.id)) walk(node.children);
      }
    };
    walk(backlog.groups);
    return ids;
  }, [backlog.groups, backlog.expanded]);

  const targets = useMemo(() => backlogMoveTargets(backlog.groups, visible), [backlog.groups, visible]);
  const levels = useMemo(() => backlogLevels(backlog.groups), [backlog.groups]);
  const parentCount = targets.parents.size;
  const anyExpanded = backlog.expanded.size > 0;

  const move = useCallback((action: BacklogMoveAction, focus: FocusKey): void => {
    setDragging(null);
    pendingFocusRef.current = { rowId: action.focusRowId ?? action.move.itemId, key: focus };
    backlog.move(action.move);
  }, [backlog]);

  // A keyed row survives a move, but the browser drops focus when the node is
  // re-inserted. Put it back on the same control of the same row, so a
  // keyboard user can keep pressing Alt+↓ without hunting for the row again.
  useEffect(() => {
    const pending = pendingFocusRef.current;
    if (pending === null) return;
    const control = document.querySelector<HTMLElement>(`tr[data-row-id="${pending.rowId}"] [data-focus-key="${pending.key}"]`);
    const active = document.activeElement;
    if (control !== null && (active === null || active === document.body)) control.focus();
    if (!backlog.busy) pendingFocusRef.current = null;
  }, [backlog.items, backlog.busy]);

  const update = useCallback((item: BacklogItem, patch: BacklogItemPatch, wire: Record<string, unknown>): void => {
    backlog.patchItem(item.id, patch);
    void (async () => {
      try {
        await api.updateItem(item.id, wire);
        if (patch.status === "done") toast.success(`#${item.id} marked done`, "Finished work leaves the backlog.");
        await backlog.reload();
      } catch (caught: unknown) {
        if (isTerminalAuthError(caught)) {
          authFailureRef.current();
          return;
        }
        toast.error(`Could not update #${item.id}`, errorMessage(caught));
        await backlog.reload();
      }
    })();
  }, [backlog]);

  const remove = useCallback((item: BacklogItem): void => {
    void (async () => {
      const confirmed = await confirm({
        title: `Delete #${item.id}?`,
        description: `“${item.title}” and its comments and history will be permanently deleted. This cannot be undone.`,
        confirmLabel: "Delete",
        destructive: true,
      });
      if (!confirmed) return;
      try {
        await api.deleteItem(item.id);
        toast.success(`Deleted #${item.id}`);
        await backlog.reload();
      } catch (caught: unknown) {
        if (isTerminalAuthError(caught)) {
          authFailureRef.current();
          return;
        }
        toast.error(`Could not delete #${item.id}`, errorMessage(caught));
      }
    })();
  }, [backlog, confirm]);

  // A refusal is announced through the same live region as a success, so the
  // user hears the outcome of every move from one place.
  const liveMessage = backlog.moveAttempt !== null
    ? backlog.moveAttempt.message
    : backlog.loading
      ? "Loading backlog…"
      : backlog.error !== ""
        ? backlog.error
        : backlog.addNotice !== ""
          ? backlog.addNotice
          : backlog.status !== "" ? backlog.status : `${backlog.items.length} backlog items loaded`;

  const empty = !backlog.loading && backlog.groups.length === 0 && backlog.error === "";

  return (
    <div class="page backlog-view bl">
      <div class="page-header">
        <div class="page-header-title">
          <h1>Backlog</h1>
          {backlog.loading && backlog.items.length === 0 ? null : (
            <span class="bl-count">{backlog.items.length} open</span>
          )}
        </div>
        <div class="page-header-actions">
          {parentCount > 0 ? (
            <Button
              variant="ghost"
              size="sm"
              icon="chevronsUpDown"
              onClick={() => backlog.setAllExpanded(!anyExpanded)}
            >
              {anyExpanded ? "Collapse all" : "Expand all"}
            </Button>
          ) : null}
          <Button size="sm" icon="plus" onClick={() => openCreateItem()}>New item</Button>
        </div>
      </div>

      <div class="page-body bl-body">
        <div class="backlog-status sr-only" role="status" aria-live="polite" aria-atomic="true">{liveMessage}</div>
        {backlog.moveAttempt === null ? null : (
          // `role="alert"` so a refused move is not merely polite: the row stayed
          // put and the user needs to know why without hunting for it. It is
          // dismissible because a refusal is a transient explanation, not a state
          // of the board.
          <div class="bl-alert bl-alert-warning backlog-refusal" role="alert">
            <Icon name="alert" size={16} />
            <span class="bl-alert-text">{backlog.moveAttempt.message}</span>
            <Button variant="ghost" size="sm" onClick={backlog.clearRefusal}>Dismiss</Button>
          </div>
        )}
        {backlog.error === "" ? null : (
          <div class="bl-alert bl-alert-danger" role="alert">
            <Icon name="alert" size={16} />
            <span class="bl-alert-text">{backlog.error}</span>
            <Button variant="outline" size="sm" onClick={backlog.refresh}>Retry</Button>
          </div>
        )}

        <div class="bl-panel">
          <form
            class="backlog-add bl-quick-add"
            aria-busy={backlog.adding}
            onSubmit={(event) => {
              event.preventDefault();
              if (draft.trim() === "") return;
              backlog.addItem(draft);
              setDraft("");
            }}
          >
            {/* A Task needs a parent, so it is not offered here: the picker only
                lists the types that are valid at the top level. */}
            <TypePicker
              value={backlog.quickAddType}
              allowTask={false}
              onChange={backlog.setQuickAddType}
              trigger={(triggerProps) => (
                <PropertyTrigger
                  triggerProps={triggerProps}
                  label={`Type for the new item: ${WORK_ITEM_TYPE_LABELS[backlog.quickAddType]}`}
                  class="bl-quick-type"
                >
                  <TypeIcon type={backlog.quickAddType} />
                  <span class="bl-quick-type-label">{WORK_ITEM_TYPE_LABELS[backlog.quickAddType]}</span>
                  <Icon name="chevronDown" size={12} class="bl-quick-chevron" />
                </PropertyTrigger>
              )}
            />
            <label for="backlog-add-title" class="sr-only">Add backlog item</label>
            <input
              id="backlog-add-title"
              class="bl-quick-input"
              name="title"
              autoComplete="off"
              value={draft}
              maxLength={256}
              placeholder="Add to the backlog…"
              aria-describedby="backlog-add-hint"
              disabled={backlog.adding}
              onInput={(event) => setDraft(event.currentTarget.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape" && draft !== "") {
                  event.preventDefault();
                  setDraft("");
                }
              }}
            />
            <span id="backlog-add-hint" class="sr-only">Press Enter to add. Tasks are created inside an existing item, so they are not offered at the top level.</span>
            <Button
              type="submit"
              size="sm"
              variant={draft.trim() === "" ? "ghost" : "default"}
              class="bl-quick-submit"
              loading={backlog.adding}
              disabled={backlog.adding || draft.trim() === ""}
            >
              {backlog.adding ? "Adding…" : "Add"}
            </Button>
          </form>
          {backlog.addError === "" ? null : <p class="bl-quick-error" role="alert">{backlog.addError}</p>}

          {empty ? (
            <EmptyState
              icon="backlog"
              title="Your backlog is empty"
              description="Capture upcoming work above, or create a fully described item. Drag rows to set priority order and nest them to break work down."
              action={<Button size="sm" icon="plus" onClick={() => openCreateItem()}>New item</Button>}
            />
          ) : (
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
                      onMove={move}
                      onRefuse={backlog.refuse}
                      onDragStateChange={setDragging}
                      onUpdate={update}
                      onDelete={remove}
                    />
                  ))}
                  {backlog.loading && backlog.items.length === 0 ? <SkeletonRows /> : null}
                </tbody>
              </table>
            </div>
          )}
        </div>
        {empty || backlog.loading ? null : (
          <p class="bl-footnote">
            <Icon name="keyboard" size={13} />
            Drag a row to reorder or nest it, or focus a row and press <kbd class="ui-kbd">Alt</kbd> with an arrow key.
          </p>
        )}
      </div>
      {confirmDialog}
    </div>
  );
}
