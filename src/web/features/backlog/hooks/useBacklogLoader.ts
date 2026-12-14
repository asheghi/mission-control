import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import { listBacklog } from "../../../api/listBacklog";
import type { MutableRef } from "preact/hooks";
import { backlogPageFromResponse } from "../data/backlogPageFromResponse";
import type { BacklogItem, BacklogItemPatch } from "../types";
import type { BacklogApi } from "../hooks";
import { BACKLOG_LOAD_ERROR } from "./BACKLOG_LOAD_ERROR";
import type { BacklogSession } from "./useBacklogSession";

/**
 * The one unpaginated read behind the view — backlog order is positional, so
 * paging it would silently drop the tail. Every accepted write is confirmed by
 * re-reading this endpoint rather than by trusting the response.
 */
export function useBacklogLoader(
  api: BacklogApi,
  session: BacklogSession,
  canonicalRef: MutableRef<readonly BacklogItem[]>,
  refreshGeneration: number,
  pruneExpanded: (ids: ReadonlySet<number>) => void,
) {
  const { isActive, generationRef, terminalAuthentication } = session;
  const loadedRef = useRef(false);
  const [canonical, setCanonical] = useState<readonly BacklogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const setCanonicalItems = useCallback((items: readonly BacklogItem[]): void => {
    canonicalRef.current = items;
    setCanonical(items);
  }, [canonicalRef]);

  const refreshBacklog = useCallback(async (preserveMessage = false): Promise<boolean> => {
    if (!isActive()) return false;
    const generation = ++generationRef.current;
    if (!loadedRef.current) setLoading(true);
    try {
      const response = await listBacklog();
      if (!isActive() || generation !== generationRef.current) return false;
      const page = backlogPageFromResponse(response);
      if (page === null) {
        loadedRef.current = true;
        setLoading(false);
        setError(BACKLOG_LOAD_ERROR);
        return false;
      }
      setCanonicalItems(page.items);
      pruneExpanded(new Set(page.items.map((item) => item.id)));
      loadedRef.current = true;
      setLoading(false);
      if (!preserveMessage) setError("");
      return true;
    } catch (caught: unknown) {
      if (!isActive() || generation !== generationRef.current) return false;
      if (terminalAuthentication(caught)) return false;
      loadedRef.current = true;
      setLoading(false);
      setError(BACKLOG_LOAD_ERROR);
      return false;
    }
  }, [api, generationRef, isActive, pruneExpanded, setCanonicalItems, terminalAuthentication]);

  useEffect(() => {
    void refreshBacklog();
  }, [refreshBacklog, refreshGeneration]);

  const patchItem = useCallback((id: number, patch: BacklogItemPatch): void => {
    if (!isActive()) return;
    setCanonicalItems(canonicalRef.current.map((item) => item.id === id ? { ...item, ...patch } : item));
  }, [canonicalRef, isActive, setCanonicalItems]);

  return { canonical, loading, error, setError, refreshBacklog, patchItem };
}
