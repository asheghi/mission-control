import type { BacklogTargets } from "../types";
import { isDescendantOf } from "./isDescendantOf";

/** Row ids the drop zone should highlight for a given drag. */
export function isDroppableRow(targets: BacklogTargets, itemId: number, rowId: number): boolean {
  return itemId !== rowId && !isDescendantOf(targets, rowId, itemId);
}
