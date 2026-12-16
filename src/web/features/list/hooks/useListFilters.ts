import { useCallback, useEffect, useRef } from "preact/hooks";
import { emptyListFilters } from "../filters/emptyListFilters";
import type { ListFilters } from "../types";
import { LIST_LIMITS } from "./LIST_LIMITS";
import type { ListCore, ScheduleRefresh } from "./types";

interface FilterActions {
  setFilter: (key: keyof ListFilters, value: string) => void;
  replaceFilters: (next: ListFilters) => void;
  clearFilters: () => void;
}

/** Filter and sort edits, the debounced search box, saved views, and reset. Every change reloads page one. */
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

  const replaceFilters = useCallback((next: ListFilters): void => {
    setSearchDraft(next.q);
    applyFilters(next);
  }, [applyFilters, setSearchDraft]);

  // Reset clears what narrows the list but keeps the chosen column order.
  const clearFilters = useCallback((): void => {
    const sort = filtersRef.current.sort;
    const cleared = sort === "" ? store.reset() : store.set({ ...emptyListFilters(), sort });
    filtersRef.current = cleared;
    setFilters(cleared);
    setSearchDraft("");
    publishSelection(new Set());
    scheduleRefresh(true, false);
  }, [publishSelection, scheduleRefresh, store, filtersRef, setFilters, setSearchDraft]);

  return { setFilter, replaceFilters, clearFilters };
}
