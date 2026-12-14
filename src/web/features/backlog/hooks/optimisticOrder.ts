import type { BacklogItem, BacklogMove } from "../types";

/**
 * Apply one move to the canonical list without asking the server, so the row
 * lands where the user put it immediately.
 *
 * `groupBacklog` sorts siblings by `(backlogPosition, id)`, so the overlay has
 * to rewrite positions rather than merely reorder the array: the destination
 * group is renumbered with the moved item spliced in at its anchor, and the
 * group it left is closed up behind it. Every other item keeps the position
 * the server gave it. Returns `null` when the intent cannot be expressed
 * locally, which leaves the canonical list on screen rather than a guess.
 */
export function optimisticOrder(items: readonly BacklogItem[], intent: BacklogMove): readonly BacklogItem[] | null {
  const moved = items.find((item) => item.id === intent.itemId);
  if (moved === undefined) return null;

  // An item's group key is its parent when that parent is present in this
  // backlog, and the top level otherwise — the same rule `groupBacklog` uses.
  const present = new Set(items.map((item) => item.id));
  const groupOf = (item: BacklogItem): number | null =>
    item.parentId !== null && item.parentId !== item.id && present.has(item.parentId) ? item.parentId : null;
  const destination = groupOf({ ...moved, parentId: intent.parentId });
  if (destination !== intent.parentId) return null;

  const positions = new Map<number, number>();
  const byPosition = (left: BacklogItem, right: BacklogItem): number =>
    left.backlogPosition - right.backlogPosition || left.id - right.id;
  const renumber = (order: readonly BacklogItem[]): void => {
    order.forEach((item, index) => positions.set(item.id, index));
  };

  const destinationSiblings = items
    .filter((item) => item.id !== moved.id && groupOf(item) === intent.parentId)
    .sort(byPosition);
  const anchor = intent.beforeId === null ? destinationSiblings.length : destinationSiblings.findIndex((item) => item.id === intent.beforeId);
  if (anchor === -1) return null;
  const nextDestination = [...destinationSiblings.slice(0, anchor), moved, ...destinationSiblings.slice(anchor)];

  // The group the item left needs its own positions closed up, or the gap it
  // left behind would keep a stale position that the server no longer has.
  if (moved.parentId !== intent.parentId) {
    renumber(items.filter((item) => item.id !== moved.id && groupOf(item) === groupOf(moved)).sort(byPosition));
  }
  renumber(nextDestination);

  return items.map((item) => {
    const position = positions.get(item.id);
    if (item.id === moved.id) return { ...moved, parentId: intent.parentId, backlogPosition: position ?? 0 };
    return position === undefined || position === item.backlogPosition ? item : { ...item, backlogPosition: position };
  });
}
