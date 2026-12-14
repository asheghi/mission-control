import type { Database } from "bun:sqlite";

/**
 * Run `fn` inside a transaction and return its result. bun:sqlite types the
 * function that `db.transaction` returns as a bare `CallableFunction`, so
 * calling it directly is an unsafe call; this wraps it with a real signature.
 */
export function inTransaction<T>(db: Database, fn: () => T): T {
  let result: T | undefined;
  const run = db.transaction(() => {
    result = fn();
  }) as unknown as () => void;
  run();
  return result as T;
}
