import { useCallback } from "preact/hooks";
import type { TargetedDragEvent, TargetedKeyboardEvent } from "preact";
import { backlogDropTarget } from "../moves/backlogDropTarget";
import { backlogItemLabel } from "../moves/backlogItemLabel";
import { backlogMoveDirectionReason } from "../moves/backlogMoveDirectionReason";
import { dropRefusalMessage } from "../moves/dropRefusalMessage";
import { isDroppableRow } from "../moves/isDroppableRow";
import type { BacklogItem, BacklogMoveAction, BacklogTargets } from "../types";
import { backlogInsertAction } from "./backlogInsertAction";
import { KEY_DIRECTIONS } from "./KEY_DIRECTIONS";
import type { DragState, FocusKey } from "./rowTypes";

interface RowDndInput {
  readonly item: BacklogItem;
  readonly targets: BacklogTargets;
  readonly actions: readonly BacklogMoveAction[];
  readonly dragging: DragState | null;
  readonly busy: boolean;
  readonly rowRef: { readonly current: HTMLTableRowElement | null };
  readonly onMove: (action: BacklogMoveAction, focus: FocusKey) => void;
  readonly onRefuse: (itemId: number, message: string) => void;
  readonly onDragStateChange: (state: DragState | null) => void;
}

/** Pointer and keyboard moves for one row, sharing one set of refusal rules. */
export function useRowDnd({ item, targets, actions, dragging, busy, rowRef, onMove, onRefuse, onDragStateChange }: RowDndInput) {
  /** Decide, from the pointer's position in the row, whether to nest or insert. */
  const dropMode = useCallback((event: TargetedDragEvent<HTMLTableRowElement>): boolean => {
    const box = rowRef.current?.getBoundingClientRect();
    if (box === undefined || box.height === 0) return false;
    // The lower part of the row means "into this item", the upper part means
    // "before this item" — one row, two zones, as in a file tree.
    return event.clientY > box.top + box.height / 2;
  }, [rowRef]);

  /** Alt+Arrow moves the row from anywhere inside it, outside open popovers. */
  const onKeyDown = (event: TargetedKeyboardEvent<HTMLTableRowElement>): void => {
    if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const direction = KEY_DIRECTIONS[event.key];
    if (direction === undefined) return;
    const target = event.target as HTMLElement;
    if (target.closest(".ui-popover") !== null) return;
    event.preventDefault();
    const action = actions.find((candidate) => candidate.id === direction);
    if (action === undefined) {
      onRefuse(item.id, `${backlogMoveDirectionReason(item, direction)}.`);
      return;
    }
    if (busy) return;
    const key = target.dataset.focusKey;
    onMove(action, key === "menu" || key === "handle" ? key : "title");
  };

  const onDragOver = (event: TargetedDragEvent<HTMLTableRowElement>): void => {
    if (dragging === null || !isDroppableRow(targets, dragging.itemId, item.id)) return;
    event.preventDefault();
    if (event.dataTransfer !== null) event.dataTransfer.dropEffect = "move";
    const nested = dropMode(event);
    if (dragging.rowId === item.id && dragging.nested === nested) return;
    onDragStateChange({ itemId: dragging.itemId, rowId: item.id, nested });
  };

  const onDragLeave = (): void => {
    if (dragging?.rowId === item.id) onDragStateChange({ itemId: dragging.itemId, rowId: null, nested: false });
  };

  const onDrop = (event: TargetedDragEvent<HTMLTableRowElement>): void => {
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
  };

  return { onKeyDown, onDragOver, onDragLeave, onDrop };
}
