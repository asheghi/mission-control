import type { Database } from "bun:sqlite";
import type { AppendToBacklogInput } from "../items";
import { requireBacklogPosition } from "./requireBacklogPosition";

/**
 * Position for a newly appended sibling. Read inside the caller's transaction
 * so concurrent appends under the same parent serialize instead of colliding.
 */
export function resolveAppendPosition(db: Database, input: AppendToBacklogInput): number {
  const maxRow = db
    .query(
      "SELECT COALESCE(MAX(backlog_position), -1) AS max_position FROM items " +
        (input.parentId === null ? "WHERE parent_id IS NULL" : "WHERE parent_id = ?"),
    )
    .get(...(input.parentId === null ? [] : [input.parentId])) as { max_position: number } | null;
  const next = requireBacklogPosition((maxRow?.max_position ?? -1) + 1);
  if (input.backlogPosition !== undefined) {
    return requireBacklogPosition(Math.max(next, input.backlogPosition));
  }
  return next;
}
