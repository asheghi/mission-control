import { useEffect, useMemo } from "preact/hooks";
import { DONE_PAGE_SIZE } from "../data/DONE_PAGE_SIZE";
import type { BoardState, BoardViewProps } from "../types";
import { useAcceptedItem } from "./useAcceptedItem";
import { useAddItem } from "./useAddItem";
import { useBoardCore } from "./useBoardCore";
import { useMoveItem } from "./useMoveItem";
import { useRefreshBoard } from "./useRefreshBoard";
import { useUpdateCard } from "./useUpdateCard";

export function useBoard({ refreshGeneration, onAuthenticationFailure }: BoardViewProps): BoardState {
  const { core, canonical, overlays, movingItems, quickAddBusy, loading, error, notice, focusRequest, moreDone } = useBoardCore(onAuthenticationFailure);
  const refreshBoard = useRefreshBoard(core);
  const updateAcceptedItem = useAcceptedItem(core);
  const moveItem = useMoveItem(core, refreshBoard, updateAcceptedItem);
  const addItem = useAddItem(core, refreshBoard, updateAcceptedItem);
  const updateItem = useUpdateCard(core, refreshBoard);

  useEffect(() => {
    void refreshBoard();
  }, [refreshBoard, refreshGeneration]);

  const { mountedRef, fetchGenerationRef, queuesRef, quickAddRef } = core;
  useEffect(() => () => {
    mountedRef.current = false;
    fetchGenerationRef.current += 1;
    for (const queue of queuesRef.current.values()) queue.queued = null;
    queuesRef.current.clear();
    quickAddRef.current.clear();
  }, [mountedRef, fetchGenerationRef, queuesRef, quickAddRef]);

  const items = useMemo(() => canonical.map((item) => {
    const status = overlays.get(item.id);
    return status === undefined || status === item.status ? item : { ...item, status };
  }), [canonical, overlays]);

  return {
    items,
    loading,
    error,
    notice,
    focusRequest,
    movingItems,
    quickAddBusy,
    refresh: () => { void refreshBoard(); },
    moreDone,
    showMoreDone: () => {
      core.doneWantedRef.current += DONE_PAGE_SIZE;
      void refreshBoard(true);
    },
    moveItem,
    addItem,
    updateItem,
  };
}
