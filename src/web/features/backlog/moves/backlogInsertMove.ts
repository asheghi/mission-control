import type { BacklogMove, BacklogTargets } from "../types";
import { groupOf } from "./groupOf";
import { backlogItemLabel } from "./backlogItemLabel";
import { describeParent } from "./describeParent";

/**
 * Build the move that puts `item` immediately before `beforeId` among the
 * children of `parentId`. Returns `null` when that is where the item already
 * is, when the anchor is the item itself, or when the API would refuse it.
 */
export function backlogInsertMove(
  targets: BacklogTargets,
  itemId: number,
  parentId: number | null,
  beforeId: number | null,
): BacklogMove | null {
  const item = targets.byId.get(itemId);
  if (item === undefined) return null;
  // A Task needs a parent. This is the server's rule too, but refusing it here
  // means the user sees the reason instead of a round trip.
  if (item.type === "task" && parentId === null) return null;
  if (parentId !== null && !targets.byId.has(parentId)) return null;
  // An item cannot become its own child: that is an immediate cycle, and the
  // server refuses a self-referential parent.
  if (parentId === itemId) return null;
  // `beforeId` must be a real sibling of the destination. A foreign anchor is
  // rejected server-side, so it is never sent from here.
  if (beforeId !== null) {
    const anchor = targets.byId.get(beforeId);
    if (anchor === undefined) return null;
    const anchorParent = anchor.parentId !== null && targets.byId.has(anchor.parentId) ? anchor.parentId : null;
    if (anchorParent !== parentId) return null;
  }
  const siblings = groupOf(targets, parentId);
  const index = siblings.findIndex((sibling) => sibling.id === itemId);
  // Where the item would land: in front of the anchor, or at the end when the
  // anchor is absent. `findIndex` returning -1 is exactly "append".
  const destination = beforeId === null ? siblings.length : siblings.findIndex((sibling) => sibling.id === beforeId);
  // Already on that line. Inserting before the sibling that immediately follows
  // is also a no-op, because that is exactly where the item already sits.
  if (index === destination) return null;
  if (index !== -1 && index + 1 === destination) return null;
  // `beforeId` is never the item itself here, because that would have made the
  // destination its own index and returned above.
  const anchor = beforeId === null ? null : targets.byId.get(beforeId) ?? null;
  return {
    itemId,
    parentId,
    beforeId,
    announcement: anchor === null
      ? `Moved ${backlogItemLabel(item)} to the end of ${describeParent(targets, parentId)}.`
      : `Moved ${backlogItemLabel(item)} before ${backlogItemLabel(anchor)}.`,
  };
}
