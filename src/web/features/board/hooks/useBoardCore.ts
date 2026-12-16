import { useCallback, useRef, useState } from "preact/hooks";
import type { WorkStatus } from "../../../../domain/types";
import { isTerminalAuthError } from "../../../public-errors/isTerminalAuthError";
import { DONE_PAGE_SIZE } from "../data/DONE_PAGE_SIZE";
import type { BoardFocusRequest, BoardFocusTarget, BoardItem } from "../types";
import type { BoardCore, BoardCoreState, StatusQueue } from "./types";

/** Refs, state, and the small helpers every other board hook builds on. */
export function useBoardCore(onAuthenticationFailure: () => void): BoardCoreState {
  const mountedRef = useRef(true);
  const terminalRef = useRef(false);
  const authFailureRef = useRef(onAuthenticationFailure);
  const fetchGenerationRef = useRef(0);
  const canonicalRef = useRef<readonly BoardItem[]>([]);
  const overlaysRef = useRef(new Map<number, WorkStatus>());
  const queuesRef = useRef(new Map<number, StatusQueue>());
  const quickAddRef = useRef(new Set<WorkStatus>());
  const focusSequenceRef = useRef(0);
  const loadedRef = useRef(false);
  const doneWantedRef = useRef(DONE_PAGE_SIZE);

  const [canonical, setCanonical] = useState<readonly BoardItem[]>([]);
  const [overlays, setOverlays] = useState<ReadonlyMap<number, WorkStatus>>(new Map());
  const [movingItems, setMovingItems] = useState<ReadonlySet<number>>(new Set());
  const [quickAddBusy, setQuickAddBusy] = useState<ReadonlySet<WorkStatus>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [moreDone, setMoreDone] = useState(false);
  const [focusRequest, setFocusRequest] = useState<BoardFocusRequest | null>(null);

  authFailureRef.current = onAuthenticationFailure;

  const isActive = useCallback((): boolean => mountedRef.current && !terminalRef.current, []);

  const setCanonicalItems = useCallback((items: readonly BoardItem[]): void => {
    canonicalRef.current = items;
    setCanonical(items);
  }, []);

  const setOverlay = useCallback((id: number, status: WorkStatus | null): void => {
    const next = new Map(overlaysRef.current);
    if (status === null) next.delete(id);
    else next.set(id, status);
    overlaysRef.current = next;
    setOverlays(next);
  }, []);

  const publishMovingItems = useCallback((): void => {
    setMovingItems(new Set(queuesRef.current.keys()));
  }, []);

  const requestFocus = useCallback((id: number, target: BoardFocusTarget | undefined, force: boolean, status: WorkStatus): void => {
    if (target === undefined) return;
    setFocusRequest({ id, target, status, force, sequence: ++focusSequenceRef.current });
  }, []);

  const terminalAuthentication = useCallback((caught: unknown): boolean => {
    if (!isTerminalAuthError(caught)) return false;
    if (!terminalRef.current) {
      terminalRef.current = true;
      fetchGenerationRef.current += 1;
      for (const queue of queuesRef.current.values()) queue.queued = null;
      queuesRef.current.clear();
      quickAddRef.current.clear();
      setMovingItems(new Set());
      setQuickAddBusy(new Set());
      authFailureRef.current();
    }
    return true;
  }, []);

  const core: BoardCore = {
    mountedRef,
    terminalRef,
    fetchGenerationRef,
    canonicalRef,
    overlaysRef,
    queuesRef,
    quickAddRef,
    loadedRef,
    doneWantedRef,
    setLoading,
    setError,
    setNotice,
    setMoreDone,
    setMovingItems,
    setQuickAddBusy,
    isActive,
    setCanonicalItems,
    setOverlay,
    publishMovingItems,
    requestFocus,
    terminalAuthentication,
  };
  return { core, canonical, overlays, movingItems, quickAddBusy, loading, error, notice, focusRequest, moreDone };
}
