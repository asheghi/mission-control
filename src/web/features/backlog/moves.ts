import type { BACKLOG_MOVE_DIRECTIONS } from "./moves/BACKLOG_MOVE_DIRECTIONS";

export type BacklogMoveDirection = (typeof BACKLOG_MOVE_DIRECTIONS)[number];

/** Where a pointer drop lands, decided from the row under the pointer. */
export interface BacklogDropTarget {
  readonly parentId: number | null;
  readonly beforeId: number | null;
}
