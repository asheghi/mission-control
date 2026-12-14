import type { BacklogGroup, BacklogItem, BacklogTargets } from "../types";

/**
 * Flatten the rendered tree into the facts a move needs: where every item
 * currently sits, and which line of the rendered list an insertion lands on.
 *
 * `rows` is the rendered order rather than a re-sort by position, so "move
 * down" means the next line the user can actually see: a collapsed parent's
 * children stay in the model but are not candidates for a visible step.
 */
export function backlogMoveTargets(groups: readonly BacklogGroup[], visible: ReadonlySet<number>): BacklogTargets {
  const byId = new Map<number, BacklogItem>();
  const rows: BacklogItem[] = [];
  const siblings = new Map<number, readonly BacklogItem[]>();
  const siblingIndex = new Map<number, number>();
  const parents = new Set<number>();
  const levels = new Map<number, number>();

  const walk = (node: BacklogGroup, level: number): void => {
    byId.set(node.item.id, node.item);
    levels.set(node.item.id, level);
    if (visible.has(node.item.id)) rows.push(node.item);
    if (node.children.length === 0) return;
    parents.add(node.item.id);
    const children = node.children.map((child) => child.item);
    siblings.set(node.item.id, children);
    children.forEach((child, index) => siblingIndex.set(child.id, index));
    for (const child of node.children) walk(child, level + 1);
  };

  const roots = groups.map((group) => group.item);
  // Key 0 is "the top level": `parentId` is null there, and no item can have
  // id 0 because ids are positive.
  siblings.set(0, roots);
  roots.forEach((root, index) => siblingIndex.set(root.id, index));
  for (const group of groups) walk(group, 1);

  return { byId, rows, siblingIndex, siblings, parents, order: rows.map((row) => row.id), levels };
}
