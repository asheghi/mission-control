import { useCallback, useRef, useState } from "preact/hooks";
import { reorderItem } from "../../../api/reorderItem";
import { rootRefusalMessage } from "../moves/rootRefusalMessage";
import type { BacklogItem, BacklogMove, BacklogMoveAttempt } from "../types";
import type { BacklogApi } from "../hooks";
import { BACKLOG_MOVE_ERROR } from "./BACKLOG_MOVE_ERROR";
import { optimisticOrder } from "./optimisticOrder";
import type { BacklogSession } from "./useBacklogSession";

interface MoveDeps {
  readonly api: BacklogApi;
  readonly session: BacklogSession;
  readonly canonicalRef: { readonly current: readonly BacklogItem[] };
  readonly setError: (message: string) => void;
  readonly refreshBacklog: (preserveMessage?: boolean) => Promise<boolean>;
}

/** One optimistic move at a time, confirmed by re-reading the backlog. */
export function useBacklogMoves({ api, session, canonicalRef, setError, refreshBacklog }: MoveDeps) {
  const { isActive, mountedRef, terminalRef, resets, terminalAuthentication } = session;
  // At most one move may be shown as applied-but-unconfirmed. While it is set,
  // another move is refused rather than queued, so the screen can never show
  // two unconfirmed positions at once.
  const inFlightRef = useRef<number | null>(null);
  const [overlay, setOverlay] = useState<{ readonly id: number; readonly items: readonly BacklogItem[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [moveAttempt, setMoveAttempt] = useState<BacklogMoveAttempt | null>(null);
  const [refusal, setRefusal] = useState("");

  const dropOptimistic = useCallback((): void => {
    inFlightRef.current = null;
    setOverlay(null);
    setBusy(false);
  }, []);
  resets.current.add(dropOptimistic);

  /**
   * Record a move the view refuses locally. Both refusal paths — a Task at the
   * top level, and a second move while one is in flight — go through here so
   * the reason reaches the live region and the banner exactly once, whichever
   * gesture produced it. Nothing is sent, so nothing is rolled back.
   */
  const refuse = useCallback((itemId: number, message: string): void => {
    if (!isActive()) return;
    setMoveAttempt({ moveId: itemId, message, focusRowId: itemId });
    setRefusal(message);
    setStatus("");
  }, [isActive]);

  const clearRefusal = useCallback((): void => {
    setRefusal("");
    setMoveAttempt(null);
  }, []);

  const move = useCallback((intent: BacklogMove): void => {
    if (!isActive()) return;
    const current = canonicalRef.current.find((item) => item.id === intent.itemId);
    if (current === undefined) return;
    // A Task cannot be top level. Refuse it here, with the reason, and send no
    // request at all: a rejected round trip would tell the user less.
    if (current.type === "task" && intent.parentId === null) {
      refuse(current.id, rootRefusalMessage(current));
      return;
    }
    if (inFlightRef.current !== null) {
      refuse(intent.itemId, "Another move is still being saved. Try again in a moment.");
      return;
    }

    inFlightRef.current = intent.itemId;
    setMoveAttempt(null);
    setRefusal("");
    setError("");
    setBusy(true);
    setStatus(`Moving ${current.title}…`);
    const projected = optimisticOrder(canonicalRef.current, intent);
    setOverlay(projected === null ? null : { id: intent.itemId, items: projected });

    void (async () => {
      try {
        await reorderItem(intent.itemId, { parentId: intent.parentId, beforeId: intent.beforeId });
        if (!isActive()) return;
        // The response only proves the write was accepted; the order it
        // produces is read back authoritatively rather than reconstructed. The
        // overlay stays up until that read lands, so the row never flickers back
        // to the pre-move order between the two.
        const confirmed = await refreshBacklog(true);
        if (!isActive()) return;
        setStatus(confirmed ? intent.announcement : BACKLOG_MOVE_ERROR);
        if (!confirmed) setError(BACKLOG_MOVE_ERROR);
      } catch (caught: unknown) {
        if (!isActive() || terminalAuthentication(caught)) return;
        // Roll back: the canonical list is untouched, so dropping the overlay
        // restores exactly the position the row had before the attempt.
        setOverlay(null);
        setStatus("");
        setError(BACKLOG_MOVE_ERROR);
        setMoveAttempt({ moveId: intent.itemId, message: BACKLOG_MOVE_ERROR, focusRowId: intent.itemId });
        await refreshBacklog(true);
      } finally {
        if (inFlightRef.current === intent.itemId) inFlightRef.current = null;
        if (mountedRef.current && !terminalRef.current) {
          setBusy(false);
          setOverlay(null);
        }
      }
    })();
  }, [api, canonicalRef, isActive, mountedRef, refuse, refreshBacklog, setError, terminalAuthentication, terminalRef]);

  return { overlay, busy, status, moveAttempt, refusal, refuse, clearRefusal, move };
}
