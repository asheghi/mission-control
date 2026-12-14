import { writeTransaction } from "../../db/database/writeTransaction";
import type { Database } from "bun:sqlite";
import { InternalError } from "../../domain/errors/InternalError";
import { countItems } from "./countItems";

/**
 * Delete the work-item graph and nothing else.
 *
 * `items` cannot simply be deleted in one statement: the hierarchy trigger
 * refuses to remove a row that still has children, so the depth is walked from
 * the leaves. The dependent tables (item links, history, mentions, comments,
 * item labels) are emptied after the items, once the graph is gone.
 */
export function clearWorkItems(db: Database): void {
  const leaves = "DELETE FROM items WHERE id NOT IN (SELECT parent_id FROM items WHERE parent_id IS NOT NULL)";
  writeTransaction(db, () => {
    // Leaves first: the hierarchy trigger blocks removing a parent that still has
    // a child, so one statement removes a whole level and the loop is bounded by
    // the depth of the tree.
    for (;;) {
      const removed = db.query(leaves).run().changes;
      if (removed === 0) break;
    }
    const remaining = countItems(db);
    // The trigger makes a stuck cycle unreachable through the service; this is
    // the guard for a database edited by hand. It must not delete the remaining
    // rows out of order, so it stops instead and says so.
    if (remaining > 0) {
      throw new InternalError(
        `Refusing to clear the board: ${remaining} work item(s) form a hierarchy the delete cannot unwind.`,
      );
    }
    db.run("DELETE FROM item_links");
    db.run("DELETE FROM history");
    db.run("DELETE FROM mentions");
    db.run("DELETE FROM comments");
    db.run("DELETE FROM item_labels");
  });
}
