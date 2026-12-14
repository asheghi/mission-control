import { useCallback } from "preact/hooks";
import { updateItem } from "../../../api/updateItem";
import { safeErrorMessage } from "../../../shell/safe-error";
import { toast } from "../../../ui/toast/toast";
import type { RowPatch, TableItem } from "../types";
import type { ListCore } from "./types";

/** Optimistic single-row edit with a field-level rollback on failure. */
export function useRowUpdate(core: ListCore): (id: number, patch: RowPatch, wire: Record<string, unknown>) => void {
  const { active, failAuthentication, publishItems, itemsRef } = core;
  return useCallback((id: number, patch: RowPatch, wire: Record<string, unknown>): void => {
    if (!active()) return;
    const previous = itemsRef.current.find((item) => item.id === id);
    if (previous === undefined) return;
    publishItems(itemsRef.current.map((item) => item.id === id ? { ...item, ...patch } : item));
    void updateItem(id, wire).catch((caught: unknown) => {
      if (!active() || failAuthentication(caught)) return;
      // Roll back only the fields this edit touched, and only if no newer
      // value (another edit, a live refresh) has replaced them since.
      publishItems(itemsRef.current.map((item) => {
        if (item.id !== id) return item;
        const restored: Record<string, unknown> = { ...item };
        for (const key of Object.keys(patch) as (keyof RowPatch)[]) {
          if (item[key] === patch[key]) restored[key] = previous[key];
        }
        return restored as unknown as TableItem;
      }));
      toast.error(`Could not update #${id}`, safeErrorMessage(caught));
    });
  }, [active, failAuthentication, publishItems, itemsRef]);
}
