import type { BacklogTargets } from "../types";
import type { BacklogDropTarget } from "../moves";
import { isDescendantOf } from "./isDescendantOf";

/**
 * Resolve a drop onto `rowId`. A drop in the middle of a row or on its handle
 * inserts before it; a drop on the lower half of a row nests inside it, which
 * is the same gesture as dropping a file into a folder. Dropping a row onto
 * itself is never a move.
 */
export function backlogDropTarget(
  targets: BacklogTargets,
  itemId: number,
  rowId: number,
  nested: boolean,
): BacklogDropTarget | null {
  if (itemId === rowId) return null;
  const row = targets.byId.get(rowId);
  if (row === undefined) return null;
  // A drop of any ancestor onto its own descendant would make a cycle.
  if (isDescendantOf(targets, rowId, itemId)) return null;
  if (nested) return { parentId: rowId, beforeId: null };
  const parentId = row.parentId !== null && targets.byId.has(row.parentId) ? row.parentId : null;
  return { parentId, beforeId: rowId };
}
