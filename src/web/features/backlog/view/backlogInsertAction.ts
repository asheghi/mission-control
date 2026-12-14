import type { BacklogItem, BacklogMoveAction, BacklogTargets } from "../types";
import { backlogMoveActions } from "../moves/backlogMoveActions";
import { describeDrop } from "./describeDrop";

/** Build a validated move for a resolved drop, reusing the keyboard path's rules. */
export function backlogInsertAction(
  targets: BacklogTargets,
  item: BacklogItem,
  parentId: number | null,
  beforeId: number | null,
): BacklogMoveAction | null {
  return backlogMoveActions(targets, item).find((action) => action.move.parentId === parentId && action.move.beforeId === beforeId)
    ?? describeDrop(targets, item, parentId, beforeId);
}
