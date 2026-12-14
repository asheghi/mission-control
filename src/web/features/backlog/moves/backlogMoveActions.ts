import type { BacklogItem, BacklogMove, BacklogMoveAction, BacklogTargets } from "../types";
import { siblingGroup } from "./siblingGroup";
import { backlogItemLabel } from "./backlogItemLabel";
import { backlogInsertMove } from "./backlogInsertMove";
import { typeAllowsRoot } from "./typeAllowsRoot";

/**
 * Every keyboard equivalent of a drag for one row, in the order they are
 * offered. Each returned action is legal from this row's position; the caller
 * renders a control for all four directions regardless, so an unavailable one
 * keeps its place in the tab order and explains itself (see
 * {@link backlogMoveActionReason}).
 */
export function backlogMoveActions(targets: BacklogTargets, item: BacklogItem): readonly BacklogMoveAction[] {
  const parentId = item.parentId !== null && targets.byId.has(item.parentId) ? item.parentId : null;
  const siblings = siblingGroup(targets, item);
  const index = siblings.findIndex((sibling) => sibling.id === item.id);
  // Moving up means landing in front of the sibling that immediately precedes
  // the item, which is always a real step: the item currently sits after it.
  const upAnchor = index > 0 ? siblings[index - 1] ?? null : undefined;
  // Moving down means landing in front of the sibling after the next one, which
  // swaps the item with its immediate follower. `null` appends, which is the
  // right answer when the item is second-to-last.
  const downAnchor = index === -1 || index >= siblings.length - 1 ? undefined : siblings[index + 2]?.id ?? null;
  const previous = previousSibling(targets, item);
  const parent = parentId === null ? null : targets.byId.get(parentId) ?? null;
  const name = backlogItemLabel(item);

  const collected: Array<BacklogMoveAction | null> = [];
  if (upAnchor !== undefined) {
    collected.push(action("up", `Move ${name} up one place`, backlogInsertMove(targets, item.id, parentId, upAnchor?.id ?? null), item.id));
  }
  if (downAnchor !== undefined) {
    collected.push(action("down", `Move ${name} down one place`, backlogInsertMove(targets, item.id, parentId, downAnchor), item.id));
  }

  // Indent: become the last child of the previous sibling. This is the keyboard
  // equivalent of dropping a row onto the item above it.
  if (previous !== null) {
    collected.push(action(
      "indent",
      `Make ${name} a child of ${backlogItemLabel(previous)}`,
      backlogInsertMove(targets, item.id, previous.id, null),
      item.id,
    ));
  }

  // Outdent: leave the parent's group and follow that parent into the group
  // above it, which is the keyboard equivalent of dragging a row one level out.
  if (parent !== null) {
    const grandParent = parent.parentId !== null && targets.byId.has(parent.parentId) ? parent.parentId : null;
    collected.push(action(
      "outdent",
      `Move ${name} out of ${backlogItemLabel(parent)}`,
      backlogInsertMove(targets, item.id, grandParent, parent.id),
      parent.id,
    ));
  }

  // Promote to the top level. Only a nested, non-Task item can take this move:
  // a Task is required to have a parent, and a root item is already there.
  if (parent !== null && typeAllowsRoot(item)) {
    collected.push(action(
      "root",
      `Move ${name} to the top level`,
      backlogInsertMove(targets, item.id, null, null),
      item.id,
    ));
  }

  return collected.filter((candidate): candidate is BacklogMoveAction => candidate !== null);
}

/** The sibling that currently precedes `item`, or `null` at the top of its group. */
function previousSibling(targets: BacklogTargets, item: BacklogItem): BacklogItem | null {
  const siblings = siblingGroup(targets, item);
  const index = siblings.findIndex((sibling) => sibling.id === item.id);
  return index <= 0 ? null : siblings[index - 1] ?? null;
}

/**
 * Wrap a keyboard action so it reports where focus belongs once it lands. A
 * `null` label means the move is not available from this row's position, so
 * the control is simply not rendered.
 */
function action(id: string, label: string | null, move: BacklogMove | null, focusRowId: number | null): BacklogMoveAction | null {
  if (move === null || label === null) return null;
  return { id, label, move, focusRowId };
}
