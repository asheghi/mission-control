import type { BacklogItem, BacklogTargets } from "../types";
import { groupOf } from "./groupOf";

/** The item's own sibling group, in render order. */
export function siblingGroup(targets: BacklogTargets, item: BacklogItem): readonly BacklogItem[] {
  return groupOf(targets, item.parentId !== null && targets.byId.has(item.parentId) ? item.parentId : null);
}
