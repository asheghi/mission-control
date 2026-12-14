import type { BacklogGroup } from "../types";

/** Level a row is drawn at: the aria-level published on the row itself. */
export function backlogLevels(groups: readonly BacklogGroup[]): ReadonlyMap<number, number> {
  const levels = new Map<number, number>();
  const walk = (node: BacklogGroup, level: number): void => {
    levels.set(node.item.id, level);
    for (const child of node.children) walk(child, level + 1);
  };
  for (const group of groups) walk(group, 1);
  return levels;
}
