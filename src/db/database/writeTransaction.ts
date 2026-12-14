import type { Database } from "bun:sqlite";

/**
 * Run `fn` inside an immediate write transaction. `BEGIN IMMEDIATE` takes the
 * write lock up front, so a second process waits on busy_timeout instead of
 * hitting SQLITE_BUSY_SNAPSHOT when a deferred transaction tries to upgrade a
 * read snapshot to a write one.
 */
export function writeTransaction<T>(db: Database, fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // The transaction may already be gone; the original error is what matters.
    }
    throw error;
  }
}
