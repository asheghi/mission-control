import { useCallback, useState } from "preact/hooks";
import { deleteItem as deleteItemRequest } from "../../../api/deleteItem";
import { toast } from "../../../ui/toast/toast";
import { DETAIL_DELETE_ERROR } from "../constants/DETAIL_DELETE_ERROR";
import type { DetailContext } from "./context";

/** Delete the item once pending edits are flushed and the user has confirmed. */
export function useDetailDelete(
  { id, refs, session, notices }: DetailContext,
  flushBeforeDelete: () => Promise<boolean>,
) {
  const { deleteConfirmedRef, mountedRef, terminalRef } = refs;
  const { active, failAuthentication } = session;
  const { setNotice } = notices;
  const [deleting, setDeleting] = useState(false);

  const deleteItem = useCallback(async (
    confirm: (id: number) => Promise<boolean> = (itemId) => Promise.resolve(window.confirm(`Delete item #${itemId}? This cannot be undone.`)),
  ): Promise<void> => {
    // The guard is set before the first await, so a second click while the
    // flush is running cannot queue a second confirmation.
    if (id === null || !active() || deleting || deleteConfirmedRef.current) return;
    deleteConfirmedRef.current = true;
    try {
      const flushed = await flushBeforeDelete();
      if (!active()) return;
      if (!flushed) return;
      if (!(await confirm(id)) || !active()) return;
      setDeleting(true);
      try {
        await deleteItemRequest(id);
        if (!active()) return;
        toast.success(`Deleted item #${id}`);
        location.hash = "#/backlog";
      } catch (caught: unknown) {
        if (!active() || failAuthentication(caught)) return;
        setNotice(DETAIL_DELETE_ERROR, "error");
      } finally {
        if (mountedRef.current && !terminalRef.current) setDeleting(false);
      }
    } finally {
      // Re-arm only while the view is alive: the guard also stops a queued
      // second click, and must not be consumed by an unmounted component.
      if (active()) deleteConfirmedRef.current = false;
    }
  }, [active, deleteConfirmedRef, deleting, failAuthentication, flushBeforeDelete, id, mountedRef, setNotice, terminalRef]);

  return { deleting, deleteItem };
}
