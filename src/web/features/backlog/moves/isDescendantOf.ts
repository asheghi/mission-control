import type { BacklogTargets } from "../types";

/** True when `candidateId` is `itemId` itself or sits somewhere below it. */
export function isDescendantOf(targets: BacklogTargets, candidateId: number, itemId: number): boolean {
  let current: number | null = candidateId;
  const seen = new Set<number>();
  while (current !== null) {
    if (current === itemId) return true;
    if (seen.has(current)) return false;
    seen.add(current);
    const item = targets.byId.get(current);
    current = item === undefined || item.parentId === null || !targets.byId.has(item.parentId) ? null : item.parentId;
  }
  return false;
}
