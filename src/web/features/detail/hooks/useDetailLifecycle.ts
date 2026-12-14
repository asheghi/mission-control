import { useCallback, useEffect, useRef } from "preact/hooks";
import type { DetailContext } from "./context";

/** Initial load, view-level refresh, and teardown that cancels every pending write. */
export function useDetailLifecycle({ refs, refresh }: Pick<DetailContext, "refs" | "refresh">, refreshGeneration: number): void {
  const { mountedRef, fetchSequenceRef, fieldQueuesRef, titleQueueRef, bodyQueueRef, labelQueueRef, stopWritesRef, titleTimerRef, bodyTimerRef } = refs;

  /** Cancel every pending write, so nothing is sent for a view that is gone. */
  const stopWrites = useCallback((): void => {
    for (const queue of fieldQueuesRef.current.values()) queue.cancelPending();
    titleQueueRef.current?.cancelPending();
    bodyQueueRef.current?.cancelPending();
    labelQueueRef.current?.cancelPending();
  }, [bodyQueueRef, fieldQueuesRef, labelQueueRef, titleQueueRef]);

  useEffect(() => { void refresh(false); }, [refresh]);
  const initialRefreshGenerationRef = useRef(refreshGeneration);
  useEffect(() => {
    if (refreshGeneration === initialRefreshGenerationRef.current) return;
    initialRefreshGenerationRef.current = refreshGeneration;
    void refresh(true);
  }, [refresh, refreshGeneration]);
  useEffect(() => () => {
    mountedRef.current = false;
    fetchSequenceRef.current += 1;
    stopWrites();
    fieldQueuesRef.current.clear();
    stopWritesRef.current = [];
    if (titleTimerRef.current !== null) window.clearTimeout(titleTimerRef.current);
    if (bodyTimerRef.current !== null) window.clearTimeout(bodyTimerRef.current);
  }, [bodyTimerRef, fetchSequenceRef, fieldQueuesRef, mountedRef, stopWrites, stopWritesRef, titleTimerRef]);

  // The auth-failure path must cancel the same pending writes the unmount path
  // does, and it runs before the queues exist on the very first render, so it
  // reads them through a ref rather than a captured closure.
  stopWritesRef.current = [stopWrites];
}
