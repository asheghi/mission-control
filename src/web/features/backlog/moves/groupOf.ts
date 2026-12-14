import type { BacklogItem, BacklogTargets } from "../types";

/** Children of `parentId` in render order; `null` means the top level. */
export function groupOf(targets: BacklogTargets, parentId: number | null): readonly BacklogItem[] {
  return (parentId === null ? targets.siblings.get(0) : targets.siblings.get(parentId)) ?? [];
}
