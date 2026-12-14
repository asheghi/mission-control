import type { BacklogItem, BacklogMoveAction, BacklogTargets } from "../types";
import { backlogItemLabel } from "../moves/backlogItemLabel";

/** Wording for a drop that no keyboard action happens to describe. */
export function describeDrop(
  targets: BacklogTargets,
  item: BacklogItem,
  parentId: number | null,
  beforeId: number | null,
): BacklogMoveAction | null {
  if (item.type === "task" && parentId === null) return null;
  const anchor = beforeId === null ? null : targets.byId.get(beforeId) ?? null;
  if (beforeId !== null && anchor === null) return null;
  const parent = parentId === null ? null : targets.byId.get(parentId) ?? null;
  if (parentId !== null && parent === null) return null;
  return {
    id: "drop",
    label: anchor === null
      ? `Moved ${backlogItemLabel(item)} into ${parent === null ? "the top level" : backlogItemLabel(parent)}.`
      : `Moved ${backlogItemLabel(item)} before ${backlogItemLabel(anchor)}.`,
    move: {
      itemId: item.id,
      parentId,
      beforeId,
      announcement: anchor === null
        ? `Moved ${backlogItemLabel(item)} to the end of ${parent === null ? "the top level" : `the children of ${backlogItemLabel(parent)}`}.`
        : `Moved ${backlogItemLabel(item)} before ${backlogItemLabel(anchor)}.`,
    },
    focusRowId: item.id,
  };
}
