import type { BacklogGroup, BacklogItem, BacklogItemPatch, BacklogMoveAction, BacklogTargets } from "../types";

export interface DragState {
  readonly itemId: number;
  /** Row the pointer is over, and whether it would nest inside it. */
  readonly rowId: number | null;
  readonly nested: boolean;
}

/** Which control in a row should hold focus once a move re-renders it. */
export type FocusKey = "menu" | "title" | "handle";

export interface RowCallbacks {
  readonly onToggle: (id: number) => void;
  readonly onMove: (action: BacklogMoveAction, focus: FocusKey) => void;
  /** Reports a move the view refuses locally, so the reason is announced. */
  readonly onRefuse: (itemId: number, message: string) => void;
  readonly onDragStateChange: (state: DragState | null) => void;
  readonly onUpdate: (item: BacklogItem, patch: BacklogItemPatch, wire: Record<string, unknown>) => void;
  readonly onDelete: (item: BacklogItem) => void;
}

export interface BacklogRowsProps extends RowCallbacks {
  readonly node: BacklogGroup;
  readonly level: number;
  readonly expanded: ReadonlySet<number>;
  readonly targets: BacklogTargets;
  readonly dragging: DragState | null;
  readonly busy: boolean;
  readonly optimisticId: number | null;
  readonly doneCounts: ReadonlyMap<number, number> | null;
}
