import type { SerialQueue, SerialQueueOptions } from "./types";

/**
 * Trailing-only serializer for an async operation: calls made while one is in
 * flight collapse into a single follow-up run carrying the *latest* arguments.
 *
 * Whole-set mutations (PATCH /api/items/:id replaces the entire label set) race
 * when they overlap: the slower request lands last and silently resurrects the
 * labels the user just removed. Routing every one of them through a queue makes
 * the final server state equal the last requested set.
 *
 * `isBusy()` covers both the in-flight run and a queued successor, which is
 * what a host uses to disable its controls.
 */
export function createSerialQueue<A extends unknown[]>(
  invoke: (...args: A) => unknown,
  { onError = null }: SerialQueueOptions<A> = {},
): SerialQueue<A> {
  // Callers outside the type system (tests, plain-JS hosts) can still pass junk.
  if (!(invoke instanceof Function)) throw new TypeError("createSerialQueue requires a function");
  // Work waiting to run. While an operation is in flight, a newer request
  // *replaces* it, so a burst of whole-set edits collapses into one trailing
  // run of the latest set instead of replaying every intermediate set against
  // the server.
  let queued: A | null = null;
  let running = false;
  let drain: Promise<void> | null = null;

  return {
    isBusy() {
      return running || queued !== null;
    },
    /**
     * Queue `args`; while a run is in flight, the newest call supersedes any
     * not-yet-started one.
     *
     * Resolves once the queue has drained *through* this request, so a caller
     * that awaits its own call never hangs on an unrelated successor.
     *
     * A failed operation is contained: it is routed to `onError` (when given)
     * and the queue keeps draining, because one rejected request must neither
     * strand the user's later edits nor surface as an unhandled rejection.
     */
    schedule(...args) {
      queued = args;
      if (drain !== null) return drain; // the in-flight run will pick this up
      drain = Promise.resolve().then(async () => {
        running = true;
        try {
          while (queued !== null) {
            const current: A = queued;
            queued = null;
            try {
              await invoke(...current);
            } catch (error) {
              if (onError !== null) onError(error, ...current);
            }
          }
        } finally {
          running = false;
          drain = null;
        }
      });
      return drain;
    },
  };
}
