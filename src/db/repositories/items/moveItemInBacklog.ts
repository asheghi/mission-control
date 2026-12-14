import type { Database } from "bun:sqlite";
import { ValidationError } from "../../../domain/errors/ValidationError";
import type { MoveItemInput, MoveItemResult } from "../items";
import { requireBacklogPosition } from "./requireBacklogPosition";

/**
 * Rewrites the sibling positions of one parent scope into 0..n-1 in the given
 * id order. Deterministic, and safe to run repeatedly.
 */
function compactPositions(db: Database, orderedIds: readonly number[]): void {
  const statement = db.query("UPDATE items SET backlog_position = ? WHERE id = ?");
  orderedIds.forEach((id, index) => {
    statement.run(index, id);
  });
}

/** Sibling ids of one parent scope in (backlog_position, id) order. */
function siblingIds(db: Database, parentId: number | null): number[] {
  const rows = db
    .query(
      "SELECT id FROM items " +
        (parentId === null ? "WHERE parent_id IS NULL" : "WHERE parent_id = ?") +
        " ORDER BY backlog_position ASC, id ASC",
    )
    .all(...(parentId === null ? [] : [parentId])) as { id: number }[];
  return rows.map((row) => row.id);
}

/**
 * Validates a `beforeId` anchor: it must exist, live under `parentId`, and not
 * be the item being moved (which would make the move a no-op with an ambiguous
 * destination).
 */
function requireSiblingAnchor(db: Database, beforeId: number, parentId: number | null, movingId: number): void {
  if (beforeId === movingId) {
    throw new ValidationError("An item cannot be repositioned before itself.");
  }
  const row = db.query("SELECT parent_id FROM items WHERE id = ?").get(beforeId) as {
    parent_id: number | null;
  } | null;
  if (row === null) throw new ValidationError(`Unknown backlog anchor item ${beforeId}.`);
  if (row.parent_id !== parentId) {
    throw new ValidationError(
      `Backlog anchor item ${beforeId} is not a sibling under parent ${parentId === null ? "root" : parentId}.`,
    );
  }
}

/**
 * Moves (and optionally reparents) one item within backlog order.
 *
 * The old and new sibling scopes are both compacted to 0..n-1 after the move,
 * so ordering stays gap-free and deterministic no matter how many moves ran
 * before. Validation lives here because only the repository can see the anchor
 * rows: an unknown anchor, an anchor in another parent scope, a self-anchor,
 * an unknown item, and self-parenting are all rejected before any write.
 *
 * Callers must wrap this in `db.transaction(...)`; reads and writes are issued
 * as separate statements on purpose so the caller owns atomicity.
 */
export function moveItemInBacklog(db: Database, input: MoveItemInput): MoveItemResult {
  const current = db.query("SELECT parent_id, backlog_position FROM items WHERE id = ?").get(input.itemId) as {
    parent_id: number | null;
    backlog_position: number;
  } | null;
  if (current === null) throw new ValidationError(`Unknown item ${input.itemId}.`);

  if (input.parentId !== null && input.parentId === input.itemId) {
    throw new ValidationError("An item cannot be its own parent.");
  }
  if (input.parentId !== null) {
    const parent = db.query("SELECT id FROM items WHERE id = ?").get(input.parentId) as { id: number } | null;
    if (parent === null) throw new ValidationError(`Unknown parent item ${input.parentId}.`);
  }

  const beforeId = input.beforeId ?? null;
  if (beforeId !== null) requireSiblingAnchor(db, beforeId, input.parentId, input.itemId);

  const oldParentId = current.parent_id;
  const oldSiblings = siblingIds(db, oldParentId).filter((id) => id !== input.itemId);
  const newSiblings = siblingIds(db, input.parentId).filter((id) => id !== input.itemId);

  // `requireSiblingAnchor` already proved the anchor is a sibling in this
  // scope, so indexOf cannot miss.
  const anchorIndex = beforeId === null ? -1 : newSiblings.indexOf(beforeId);
  const insertAt = anchorIndex < 0 ? newSiblings.length : anchorIndex;
  newSiblings.splice(insertAt, 0, input.itemId);

  // Park the moved row above every position either scope can use, then
  // reparent it. Parking first matters for a same-parent reorder: the row would
  // otherwise still hold its old position when the destination compaction runs
  // and would be overwritten by whichever sibling claims that slot.
  const parkedPosition = requireBacklogPosition(oldSiblings.length + newSiblings.length + 1);
  db.query("UPDATE items SET parent_id = ?, backlog_position = ? WHERE id = ?").run(
    input.parentId,
    parkedPosition,
    input.itemId,
  );

  // Old scope first: when both scopes are the same, the destination compaction
  // must run last so it owns the moved row's final position.
  if (oldParentId !== input.parentId) compactPositions(db, oldSiblings);
  compactPositions(db, newSiblings);

  return { itemId: input.itemId, parentId: input.parentId, backlogPosition: insertAt };
}
