import { useCallback } from "preact/hooks";
import type { WorkStatus } from "../../../../domain/types";
import { BOARD_COLUMN_LABELS } from "../boardColumnLabels";
import { boardItemFromResponse } from "../data/boardItemFromResponse";
import { isWorkStatus } from "../data/isWorkStatus";
import { createItem } from "../../../api/createItem";
import { updateItem } from "../../../api/updateItem";
import { BOARD_ERRORS } from "./boardErrors";
import type { BoardCore, RefreshBoard, UpdateAcceptedItem } from "./types";

/** Quick-add: create the item, then move it into the requested column. */
export function useAddItem(
  core: BoardCore,
  refreshBoard: RefreshBoard,
  updateAcceptedItem: UpdateAcceptedItem,
): (status: WorkStatus, title: string) => Promise<boolean> {
  const {
    isActive, mountedRef, terminalRef, canonicalRef, quickAddRef,
    setError, setNotice, setQuickAddBusy, setCanonicalItems, terminalAuthentication,
  } = core;

  const setQuickBusy = useCallback((status: WorkStatus, busy: boolean): void => {
    const next = new Set(quickAddRef.current);
    if (busy) next.add(status);
    else next.delete(status);
    quickAddRef.current = next;
    setQuickAddBusy(next);
  }, [quickAddRef, setQuickAddBusy]);

  return useCallback(async (status: WorkStatus, title: string): Promise<boolean> => {
    const trimmed = title.trim();
    if (!isActive() || !isWorkStatus(status) || trimmed === "" || quickAddRef.current.has(status)) return false;
    setError("");
    setNotice("Adding item…");
    setQuickBusy(status, true);
    try {
      const createResponse = await createItem({ title: trimmed });
      if (!isActive()) return false;
      const created = boardItemFromResponse(createResponse);
      if (created === null) throw new Error("Invalid create response");
      setCanonicalItems([...canonicalRef.current.filter((item) => item.id !== created.id), created]);

      if (status !== "todo") {
        try {
          const updateResponse = await updateItem(created.id, { status });
          if (!isActive()) return true;
          if (!updateAcceptedItem(created.id, status, updateResponse)) throw new Error("Invalid update response");
        } catch (caught: unknown) {
          if (!isActive()) return true;
          setNotice("");
          setError(BOARD_ERRORS.partialAdd);
          if (!terminalAuthentication(caught)) {
            await refreshBoard(true);
            if (isActive()) setError(BOARD_ERRORS.partialAdd);
          }
          return true;
        }
      }

      setNotice(`Added item to ${BOARD_COLUMN_LABELS[status]}.`);
      void refreshBoard(true);
      return true;
    } catch (caught: unknown) {
      if (!isActive() || terminalAuthentication(caught)) return false;
      setNotice("");
      setError(BOARD_ERRORS.add);
      await refreshBoard(true);
      if (isActive()) setError(BOARD_ERRORS.add);
      return false;
    } finally {
      if (mountedRef.current && !terminalRef.current) setQuickBusy(status, false);
    }
  }, [isActive, mountedRef, terminalRef, canonicalRef, quickAddRef, setError, setNotice, setQuickBusy, setCanonicalItems, terminalAuthentication, refreshBoard, updateAcceptedItem]);
}
