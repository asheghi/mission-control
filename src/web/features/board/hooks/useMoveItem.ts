import { useCallback } from "preact/hooks";
import type { WorkStatus } from "../../../../domain/types";
import { BOARD_COLUMN_LABELS } from "../boardColumnLabels";
import { isPositiveId } from "../../../lib/isPositiveId";
import { isWorkStatus } from "../data/isWorkStatus";
import type { BoardFocusTarget } from "../types";
import { updateItem } from "../../../api/updateItem";
import { BOARD_ERRORS } from "./boardErrors";
import type { BoardCore, RefreshBoard, StatusQueue, UpdateAcceptedItem } from "./types";

/** A later move may have been queued while an await was in flight. */
function hasQueued(queue: StatusQueue): boolean {
  return queue.queued !== null;
}

/**
 * Optimistic status moves. Each item has a queue so rapid moves collapse to
 * the latest intent; the server's answer (or a refusal) settles the overlay.
 */
export function useMoveItem(
  core: BoardCore,
  refreshBoard: RefreshBoard,
  updateAcceptedItem: UpdateAcceptedItem,
): (id: number, status: WorkStatus, focusTarget?: BoardFocusTarget) => void {
  const {
    isActive, mountedRef, terminalRef, canonicalRef, overlaysRef, queuesRef,
    setError, setNotice, setOverlay, publishMovingItems, requestFocus, terminalAuthentication,
  } = core;

  const drainStatusQueue = useCallback(async (id: number, queue: StatusQueue): Promise<void> => {
    if (queue.running) return;
    queue.running = true;
    try {
      while (isActive() && hasQueued(queue)) {
        const intent = queue.queued;
        if (intent === null) break;
        queue.queued = null;
        try {
          const response = await updateItem(id, { status: intent.status });
          if (!isActive()) return;
          if (!updateAcceptedItem(id, intent.status, response)) throw new Error("Invalid update response");
          setError("");
          setNotice(`Moved item to ${BOARD_COLUMN_LABELS[intent.status]}.`);
          requestFocus(id, intent.focusTarget, true, intent.status);
          await refreshBoard(true);
        } catch (caught: unknown) {
          if (!isActive() || terminalAuthentication(caught)) return;
          if (!hasQueued(queue)) setOverlay(id, null);
          setNotice("");
          setError(BOARD_ERRORS.move);
          const previousStatus = canonicalRef.current.find((item) => item.id === id)?.status ?? intent.status;
          requestFocus(id, intent.focusTarget, true, previousStatus);
          await refreshBoard(true);
          if (isActive()) {
            setNotice("");
            setError(BOARD_ERRORS.move);
          }
        }
        if (!isActive()) return;
        if (!hasQueued(queue)) setOverlay(id, null);
      }
    } finally {
      queue.running = false;
      if (!hasQueued(queue)) {
        queuesRef.current.delete(id);
        if (mountedRef.current && !terminalRef.current) publishMovingItems();
      }
    }
  }, [isActive, mountedRef, terminalRef, canonicalRef, queuesRef, setError, setNotice, setOverlay, publishMovingItems, requestFocus, terminalAuthentication, refreshBoard, updateAcceptedItem]);

  return useCallback((id: number, status: WorkStatus, focusTarget?: BoardFocusTarget): void => {
    if (!isActive() || !isPositiveId(id) || !isWorkStatus(status)) return;
    const item = canonicalRef.current.find((candidate) => candidate.id === id);
    if (item === undefined) return;
    const currentStatus = overlaysRef.current.get(id) ?? item.status;
    if (currentStatus === status) return;

    setError("");
    setNotice(`Moving item to ${BOARD_COLUMN_LABELS[status]}…`);
    setOverlay(id, status);
    requestFocus(id, focusTarget, false, status);

    let queue = queuesRef.current.get(id);
    if (queue === undefined) {
      queue = { running: false, queued: null };
      queuesRef.current.set(id, queue);
      publishMovingItems();
    }
    queue.queued = { status, focusTarget };
    void drainStatusQueue(id, queue);
  }, [drainStatusQueue, isActive, canonicalRef, overlaysRef, queuesRef, setError, setNotice, setOverlay, publishMovingItems, requestFocus]);
}
