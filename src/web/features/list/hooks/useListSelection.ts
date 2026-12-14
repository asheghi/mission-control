import { useCallback } from "preact/hooks";
import type { ListCore } from "./types";

interface SelectionActions {
  toggleSelected: (id: number, checked: boolean) => void;
  toggleAll: (checked: boolean) => void;
  clearSelection: () => void;
}

/** Row selection; locked while a bulk update is in flight. */
export function useListSelection(core: ListCore, bulkBusy: boolean): SelectionActions {
  const { itemsRef, selectedRef, publishSelection } = core;

  const toggleSelected = useCallback((id: number, checked: boolean): void => {
    if (bulkBusy || !itemsRef.current.some((item) => item.id === id)) return;
    const next = new Set(selectedRef.current);
    if (checked) next.add(id);
    else next.delete(id);
    publishSelection(next);
  }, [bulkBusy, publishSelection, itemsRef, selectedRef]);

  const toggleAll = useCallback((checked: boolean): void => {
    if (bulkBusy) return;
    const next = new Set(selectedRef.current);
    for (const item of itemsRef.current) {
      if (checked) next.add(item.id);
      else next.delete(item.id);
    }
    publishSelection(next);
  }, [bulkBusy, publishSelection, itemsRef, selectedRef]);

  const clearSelection = useCallback((): void => publishSelection(new Set()), [publishSelection]);

  return { toggleSelected, toggleAll, clearSelection };
}
