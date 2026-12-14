import { useCallback } from "preact/hooks";
import { bulkUpdateItems } from "../../../api/bulkUpdateItems";
import { safeErrorMessage } from "../../../shell/safe-error";
import { toast } from "../../../ui/toast/toast";
import { itemCount } from "../itemCount";
import type { BulkPatch } from "../types";
import { LIST_LIMITS } from "./LIST_LIMITS";
import type { ListCore, ScheduleRefresh } from "./types";

/** Apply one patch to every selected row, in atomic chunks the endpoint accepts. */
export function useBulkApply(core: ListCore, scheduleRefresh: ScheduleRefresh, bulkBusy: boolean): (patch: BulkPatch, description: string) => void {
  const { active, failAuthentication, selectedRef, setBulkBusy, setNotice, mountedRef, terminalRef } = core;
  return useCallback((patch: BulkPatch, description: string): void => {
    if (!active() || bulkBusy || selectedRef.current.size === 0) return;
    const ids = [...selectedRef.current];
    setBulkBusy(true);
    setNotice(`Updating ${itemCount(ids.length)}…`);
    void (async () => {
      let updated = 0;
      try {
        for (let start = 0; start < ids.length; start += LIST_LIMITS.bulkChunk) {
          await bulkUpdateItems(ids.slice(start, start + LIST_LIMITS.bulkChunk), { ...patch });
          updated += Math.min(LIST_LIMITS.bulkChunk, ids.length - start);
        }
        if (!active()) return;
        toast.success(`Updated ${itemCount(ids.length)}`, description);
        setNotice(`Updated ${itemCount(ids.length)}.`);
      } catch (caught: unknown) {
        if (!active() || failAuthentication(caught)) return;
        setNotice("");
        toast.error(
          updated === 0 ? "Bulk update failed" : `Updated ${updated} of ${ids.length} items`,
          updated === 0 ? `${safeErrorMessage(caught)} No items were changed.` : safeErrorMessage(caught),
        );
      } finally {
        if (mountedRef.current && !terminalRef.current) {
          setBulkBusy(false);
          scheduleRefresh(true, true);
        }
      }
    })();
  }, [active, bulkBusy, failAuthentication, scheduleRefresh, selectedRef, setBulkBusy, setNotice, mountedRef, terminalRef]);
}
