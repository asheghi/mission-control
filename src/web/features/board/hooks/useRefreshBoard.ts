import { useCallback } from "preact/hooks";
import { fetchBoardItems } from "../data/fetchBoardItems";
import { BOARD_ERRORS } from "./boardErrors";
import type { BoardCore, RefreshBoard } from "./types";

/** Reload the whole board; stale responses (older generation) are dropped. */
export function useRefreshBoard(core: BoardCore): RefreshBoard {
  const { isActive, fetchGenerationRef, loadedRef, doneWantedRef, setLoading, setError, setNotice, setMoreDone, setCanonicalItems, terminalAuthentication } = core;
  return useCallback(async (preserveMessage = false): Promise<boolean> => {
    if (!isActive()) return false;
    const generation = ++fetchGenerationRef.current;
    if (!loadedRef.current) setLoading(true);
    try {
      const result = await fetchBoardItems(doneWantedRef.current);
      if (!isActive() || generation !== fetchGenerationRef.current) return false;
      if (result === null) {
        loadedRef.current = true;
        setLoading(false);
        setError(BOARD_ERRORS.load);
        setNotice("");
        return false;
      }
      setCanonicalItems(result.items);
      setMoreDone(result.moreDone);
      loadedRef.current = true;
      setLoading(false);
      if (!preserveMessage) {
        setError("");
        setNotice("");
      }
      return true;
    } catch (caught: unknown) {
      if (!isActive() || generation !== fetchGenerationRef.current) return false;
      if (terminalAuthentication(caught)) return false;
      loadedRef.current = true;
      setLoading(false);
      setError(BOARD_ERRORS.load);
      setNotice("");
      return false;
    }
  }, [isActive, fetchGenerationRef, loadedRef, doneWantedRef, setLoading, setError, setNotice, setMoreDone, setCanonicalItems, terminalAuthentication]);
}
