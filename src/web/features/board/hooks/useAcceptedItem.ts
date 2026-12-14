import { useCallback } from "preact/hooks";
import type { WorkStatus } from "../../../../domain/types";
import { boardItemFromResponse } from "../data/boardItemFromResponse";
import type { BoardCore, UpdateAcceptedItem } from "./types";

/** Adopt the server's copy of an item once it confirms the requested status. */
export function useAcceptedItem(core: BoardCore): UpdateAcceptedItem {
  const { canonicalRef, setCanonicalItems } = core;
  return useCallback((id: number, status: WorkStatus, response: unknown): boolean => {
    const returned = boardItemFromResponse(response);
    if (returned === null || returned.id !== id || returned.status !== status) return false;
    setCanonicalItems(canonicalRef.current.map((item) => item.id === id ? returned : item));
    return true;
  }, [canonicalRef, setCanonicalItems]);
}
