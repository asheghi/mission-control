import { useCallback } from "preact/hooks";
import { listItems } from "../../../api/listItems";
import { localToday } from "../../../lib/dates/localToday";
import { tablePageFromResponse } from "../data/tablePageFromResponse";
import { listFiltersToQuery } from "../filters/listFiltersToQuery";
import { applyAppendPage } from "./applyAppendPage";
import { applyResetPage } from "./applyResetPage";
import { filterQueryKey } from "./filterQueryKey";
import { LIST_ERRORS } from "./LIST_ERRORS";
import { LIST_LIMITS } from "./LIST_LIMITS";
import type { ListCore, RefreshIntent, ScheduleRefresh } from "./types";

/**
 * Serialize page loads: one request at a time, the newest queued intent wins,
 * and a response for a superseded intent is discarded.
 */
export function useListRefresh(core: ListCore): ScheduleRefresh {
  const { active, failAuthentication, terminatePagination, runningRef, queuedRef, intentTokenRef, mountedRef } = core;

  const performRefresh = useCallback(async (initial: RefreshIntent): Promise<void> => {
    if (!active()) return;
    if (runningRef.current) {
      queuedRef.current = initial;
      return;
    }
    runningRef.current = true;
    let intent: RefreshIntent | null = initial;
    try {
      while (intent !== null && active()) {
        const current = intent;
        const currentFilters = core.filtersRef.current;
        const params: Record<string, string | number> = { ...listFiltersToQuery(currentFilters, localToday()), limit: LIST_LIMITS.pageSize };
        const queryKey = filterQueryKey(currentFilters);
        const requestedCursor = !current.reset ? core.nextCursorRef.current : null;
        if (requestedCursor !== null) params.cursor = requestedCursor;

        if (!core.loadedRef.current || current.reset) core.setLoading(true);
        else core.setLoadingMore(true);
        core.setError("");
        try {
          const response = await listItems(params);
          if (!active() || current.token !== intentTokenRef.current) {
            intent = queuedRef.current;
            queuedRef.current = null;
            continue;
          }
          const page = tablePageFromResponse(response);
          if (page === null) terminatePagination(LIST_ERRORS.data);
          else if (current.reset) applyResetPage(core, page, queryKey, current.preserveSelection);
          else applyAppendPage(core, page, queryKey, requestedCursor);
        } catch (caught: unknown) {
          if (active() && current.token === intentTokenRef.current && !failAuthentication(caught)) {
            terminatePagination(LIST_ERRORS.load);
            core.loadedRef.current = true;
          }
        }
        intent = queuedRef.current;
        queuedRef.current = null;
      }
    } finally {
      runningRef.current = false;
      if (mountedRef.current) {
        core.setLoading(false);
        core.setLoadingMore(false);
      }
    }
  }, [active, failAuthentication, terminatePagination, runningRef, queuedRef, intentTokenRef, mountedRef, core]);

  return useCallback((reset: boolean, preserveSelection: boolean): void => {
    if (!active()) return;
    const intent = { reset, preserveSelection, token: ++intentTokenRef.current };
    if (runningRef.current) queuedRef.current = intent;
    else void performRefresh(intent);
  }, [active, performRefresh, intentTokenRef, runningRef, queuedRef]);
}
