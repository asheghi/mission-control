import { useCallback, useEffect, useRef } from "preact/hooks";
import type { ListFilters } from "../types";
import { LIST_LIMITS } from "./LIST_LIMITS";
import type { ListCore, ScheduleRefresh } from "./types";

interface FilterActions {
  setFilter: (key: keyof ListFilters, value: string) => void;
  clearFilters: () => void;
}

/** Filter edits, the debounced search box, and reset. Every change reloads page one. */
export function useListFilters(core: ListCore, scheduleRefresh: ScheduleRefresh, searchDraft: string): FilterActions {
  const { store, filtersRef, setFilters, setSearchDraft, publishSelection } = core;

  const applyFilters = useCallback((next: ListFilters): void => {
    const stored = store.set(next);
    filtersRef.current = stored;
    setFilters(stored);
    publishSelection(new Set());
    scheduleRefresh(true, false);
  }, [publishSelection, scheduleRefresh, store, filtersRef, setFilters]);

  const setFilter = useCallback((key: keyof ListFilters, value: string): void => {
    if (key === "q") setSearchDraft(value);
    applyFilters({ ...filtersRef.current, [key]: value });
  }, [applyFilters, filtersRef, setSearchDraft]);

  const initialSearchRef = useRef(true);
  useEffect(() => {
    if (initialSearchRef.current) {
      initialSearchRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      const q = searchDraft.trim();
      if (q !== filtersRef.current.q) applyFilters({ ...filtersRef.current, q });
    }, LIST_LIMITS.searchDebounceMs);
    return () => window.clearTimeout(timer);
  }, [applyFilters, searchDraft, filtersRef]);

  const clearFilters = useCallback((): void => {
    const cleared = store.reset();
    filtersRef.current = cleared;
    setFilters(cleared);
    setSearchDraft("");
    publishSelection(new Set());
    scheduleRefresh(true, false);
  }, [publishSelection, scheduleRefresh, store, filtersRef, setFilters, setSearchDraft]);

  return { setFilter, clearFilters };
}
