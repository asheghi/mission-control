import { useCallback } from "preact/hooks";
import { boardItemFromResponse } from "../data/boardItemFromResponse";
import { isPositiveId } from "../../../lib/isPositiveId";
import type { BoardItemPatch } from "../types";
import { updateItem } from "../../../api/updateItem";
import type { BoardCore, RefreshBoard } from "./types";

/**
 * Change a card's priority or assignee in place. The card shows the new
 * value at once; the server's answer replaces it, and a refusal restores the
 * board from a fresh read so nothing stale is left on screen.
 */
export function useUpdateCard(
  core: BoardCore,
  refreshBoard: RefreshBoard,
): (id: number, patch: BoardItemPatch, wire: Record<string, unknown>) => Promise<boolean> {
  const { isActive, canonicalRef, setCanonicalItems, terminalAuthentication } = core;
  return useCallback(async (id: number, patch: BoardItemPatch, wire: Record<string, unknown>): Promise<boolean> => {
    if (!isActive() || !isPositiveId(id)) return false;
    setCanonicalItems(canonicalRef.current.map((item) => item.id === id ? { ...item, ...patch } : item));
    try {
      const response = await updateItem(id, wire);
      if (!isActive()) return false;
      const returned = boardItemFromResponse(response);
      if (returned !== null && returned.id === id) {
        setCanonicalItems(canonicalRef.current.map((item) => item.id === id ? returned : item));
      }
      return true;
    } catch (caught: unknown) {
      if (!isActive() || terminalAuthentication(caught)) return false;
      await refreshBoard(true);
      throw caught;
    }
  }, [isActive, canonicalRef, setCanonicalItems, terminalAuthentication, refreshBoard]);
}
