import { useEffect, useRef } from "preact/hooks";
import type { ListState, ListViewProps } from "../types";
import { useBulkApply } from "./useBulkApply";
import { useCsvExport } from "./useCsvExport";
import { useListCore } from "./useListCore";
import { useListFilters } from "./useListFilters";
import { useListOptions } from "./useListOptions";
import { useListRefresh } from "./useListRefresh";
import { useListSelection } from "./useListSelection";
import { useRowUpdate } from "./useRowUpdate";

export function useList(props: ListViewProps): ListState {
  const { core, values } = useListCore(props);
  const scheduleRefresh = useListRefresh(core);
  const { setFilter, replaceFilters, clearFilters } = useListFilters(core, scheduleRefresh, values.searchDraft);
  const { toggleSelected, toggleAll, clearSelection } = useListSelection(core, values.bulkBusy);
  const updateRow = useRowUpdate(core);
  const bulkApply = useBulkApply(core, scheduleRefresh, values.bulkBusy);
  const exportCsv = useCsvExport(core);
  useListOptions(core, scheduleRefresh);

  const { refreshGeneration } = props;
  const initialGenerationRef = useRef(refreshGeneration);
  useEffect(() => {
    if (refreshGeneration === initialGenerationRef.current) return;
    initialGenerationRef.current = refreshGeneration;
    scheduleRefresh(true, true);
  }, [refreshGeneration, scheduleRefresh]);

  const { mountedRef, intentTokenRef, queuedRef } = core;
  useEffect(() => () => {
    mountedRef.current = false;
    intentTokenRef.current += 1;
    queuedRef.current = null;
  }, [mountedRef, intentTokenRef, queuedRef]);

  return {
    items: values.items,
    participants: values.participants,
    labels: values.labels,
    filters: values.filters,
    selected: values.selected,
    nextCursor: values.nextCursor,
    canLoadMore: values.nextCursor !== null && !values.paginationTerminated,
    loading: values.loading,
    loadingMore: values.loadingMore,
    bulkBusy: values.bulkBusy,
    exporting: values.exporting,
    error: values.error,
    notice: values.notice,
    setFilter,
    replaceFilters,
    setSearchDraft: core.setSearchDraft,
    searchDraft: values.searchDraft,
    clearFilters,
    toggleSelected,
    toggleAll,
    clearSelection,
    updateRow,
    bulkApply,
    exportCsv,
    loadMore: () => {
      if (!core.paginationTerminatedRef.current && core.nextCursorRef.current !== null) scheduleRefresh(false, true);
    },
    retry: () => scheduleRefresh(true, true),
  };
}
