import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import * as apiModule from "../../api.js";
import { isTerminalAuthError } from "../../public-errors.js";
import { localToday } from "../../lib/dates";
import { safeErrorMessage } from "../../shell/safe-error";
import { toast } from "../../ui";
import { buildCsv, CSV_EXPORT_CAP, csvFilename } from "./csv";
import { labelsFromResponse, participantsFromResponse, tablePageFromResponse } from "./data";
import { createListFilterStore, listFiltersToQuery } from "./filters";
import type { ListFilterStore } from "./filters";
import type { BulkPatch, ListFilters, ListLabel, ListParticipant, ListState, ListViewProps, RowPatch, TableItem } from "./types";

const PAGE_SIZE = 25;
const EXPORT_PAGE_SIZE = 100;
/** The bulk endpoint accepts at most this many ids per (atomic) call. */
const BULK_CHUNK = 200;
const SEARCH_DEBOUNCE_MS = 250;
export const LIST_LOAD_ERROR = "Could not load work items. Please try again.";
export const LIST_FILTER_ERROR = "Some filter options could not be loaded.";
export const LIST_DATA_ERROR = "Workboard returned list data in an unexpected format.";
export const LIST_PAGINATION_ERROR = "Could not load more work items because pagination did not advance.";

function itemCount(count: number): string {
  return `${count} ${count === 1 ? "item" : "items"}`;
}

interface ApiResponse {
  readonly data: unknown;
  readonly meta?: unknown;
}

interface ListApi {
  listItems: (params: Record<string, string | number>) => Promise<ApiResponse>;
  listParticipants: () => Promise<ApiResponse>;
  listLabels: () => Promise<ApiResponse>;
  updateItem: (id: number, patch: Record<string, unknown>) => Promise<unknown>;
  bulkUpdateItems: (ids: number[], patch: BulkPatch) => Promise<ApiResponse>;
}

interface RefreshIntent {
  readonly reset: boolean;
  readonly preserveSelection: boolean;
  readonly token: number;
}

const api = apiModule as ListApi;

function filterQueryKey(filters: ListFilters): string {
  return JSON.stringify([filters.status, filters.type, filters.assignee, filters.label, filters.q, filters.due]);
}

export function useList({ refreshGeneration, onAuthenticationFailure }: ListViewProps): ListState {
  const [store] = useState<ListFilterStore>(() => createListFilterStore());
  // A restored status, type, or due filter the API would reject falls back to
  // "all" inside the store (sanitizeListFilters); the filters beside it are
  // left untouched, so one stale value cannot silently widen the others.
  const [initialFilters] = useState<ListFilters>(() => store.load());

  const mountedRef = useRef(true);
  const terminalRef = useRef(false);
  const authFailureRef = useRef(onAuthenticationFailure);
  const intentTokenRef = useRef(0);
  const runningRef = useRef(false);
  const queuedRef = useRef<RefreshIntent | null>(null);
  const loadedRef = useRef(false);
  const itemsRef = useRef<readonly TableItem[]>([]);
  const seenIdsRef = useRef(new Set<number>());
  const selectedRef = useRef(new Set<number>());
  const nextCursorRef = useRef<string | null>(null);
  const cursorHistoryRef = useRef(new Map<string, Set<string>>());
  const paginationTerminatedRef = useRef(false);
  const filtersRef = useRef<ListFilters>(initialFilters);

  const [items, setItems] = useState<readonly TableItem[]>([]);
  const [participants, setParticipants] = useState<readonly ListParticipant[]>([]);
  const [labels, setLabels] = useState<readonly ListLabel[]>([]);
  const [filters, setFilters] = useState<ListFilters>(initialFilters);
  const [searchDraft, setSearchDraftState] = useState(initialFilters.q);
  const [selected, setSelected] = useState<ReadonlySet<number>>(new Set());
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [paginationTerminated, setPaginationTerminated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  authFailureRef.current = onAuthenticationFailure;

  const active = useCallback((): boolean => mountedRef.current && !terminalRef.current, []);

  const failAuthentication = useCallback((caught: unknown): boolean => {
    if (!isTerminalAuthError(caught)) return false;
    if (!terminalRef.current) {
      terminalRef.current = true;
      intentTokenRef.current += 1;
      queuedRef.current = null;
      authFailureRef.current();
    }
    return true;
  }, []);

  const publishItems = useCallback((next: readonly TableItem[]): void => {
    itemsRef.current = next;
    setItems(next);
  }, []);

  const publishSelection = useCallback((next: Set<number>): void => {
    selectedRef.current = next;
    setSelected(next);
  }, []);

  const terminatePagination = useCallback((message: string): void => {
    paginationTerminatedRef.current = true;
    setPaginationTerminated(true);
    setError(message);
    setNotice("");
  }, []);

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
        const currentFilters = filtersRef.current;
        const params: Record<string, string | number> = { ...listFiltersToQuery(currentFilters, localToday()), limit: PAGE_SIZE };
        const queryKey = filterQueryKey(currentFilters);
        const requestedCursor = !current.reset ? nextCursorRef.current : null;
        if (requestedCursor !== null) params.cursor = requestedCursor;

        if (!loadedRef.current || current.reset) setLoading(true);
        else setLoadingMore(true);
        setError("");
        try {
          const response = await api.listItems(params);
          if (!active() || current.token !== intentTokenRef.current) {
            intent = queuedRef.current;
            queuedRef.current = null;
            continue;
          }
          const page = tablePageFromResponse(response);
          if (page === null) {
            terminatePagination(LIST_DATA_ERROR);
          } else if (current.reset) {
            const nextSeenIds = new Set(page.items.map((item) => item.id));
            const nextHistory = new Set<string>();
            if (page.nextCursor !== null) nextHistory.add(page.nextCursor);
            cursorHistoryRef.current.set(queryKey, nextHistory);
            seenIdsRef.current = nextSeenIds;
            publishItems(page.items);
            nextCursorRef.current = page.nextCursor;
            setNextCursor(page.nextCursor);
            paginationTerminatedRef.current = false;
            setPaginationTerminated(false);
            if (!current.preserveSelection) publishSelection(new Set());
            else {
              // Keep the rows that are still on screen selected, so a bulk
              // change can be followed by another without reselecting.
              const kept = new Set([...selectedRef.current].filter((id) => nextSeenIds.has(id)));
              if (kept.size !== selectedRef.current.size) publishSelection(kept);
            }
            loadedRef.current = true;
            setError("");
          } else {
            const history = cursorHistoryRef.current.get(queryKey) ?? new Set<string>();
            const appended = page.items.filter((item) => !seenIdsRef.current.has(item.id));
            const cursorRepeated = page.nextCursor !== null
              && (page.nextCursor === requestedCursor || history.has(page.nextCursor));
            const noProgress = page.nextCursor !== null && appended.length === 0;
            if (cursorRepeated || noProgress) {
              terminatePagination(LIST_PAGINATION_ERROR);
            } else {
              const nextSeenIds = new Set(seenIdsRef.current);
              for (const item of appended) nextSeenIds.add(item.id);
              seenIdsRef.current = nextSeenIds;
              publishItems([...itemsRef.current, ...appended]);
              if (page.nextCursor !== null) history.add(page.nextCursor);
              cursorHistoryRef.current.set(queryKey, history);
              nextCursorRef.current = page.nextCursor;
              setNextCursor(page.nextCursor);
              setError("");
            }
          }
        } catch (caught: unknown) {
          if (active() && current.token === intentTokenRef.current && !failAuthentication(caught)) {
            terminatePagination(LIST_LOAD_ERROR);
            loadedRef.current = true;
          }
        }
        intent = queuedRef.current;
        queuedRef.current = null;
      }
    } finally {
      runningRef.current = false;
      if (mountedRef.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [active, failAuthentication, publishItems, publishSelection, terminatePagination]);

  const scheduleRefresh = useCallback((reset: boolean, preserveSelection: boolean): void => {
    if (!active()) return;
    const intent = { reset, preserveSelection, token: ++intentTokenRef.current };
    if (runningRef.current) queuedRef.current = intent;
    else void performRefresh(intent);
  }, [active, performRefresh]);

  const applyFilters = useCallback((next: ListFilters): void => {
    const stored = store.set(next);
    filtersRef.current = stored;
    setFilters(stored);
    publishSelection(new Set());
    scheduleRefresh(true, false);
  }, [publishSelection, scheduleRefresh, store]);

  const setFilter = useCallback((key: keyof ListFilters, value: string): void => {
    if (key === "q") setSearchDraftState(value);
    applyFilters({ ...filtersRef.current, [key]: value });
  }, [applyFilters]);

  const setSearchDraft = useCallback((value: string): void => {
    setSearchDraftState(value);
  }, []);

  const initialSearchRef = useRef(true);
  useEffect(() => {
    if (initialSearchRef.current) {
      initialSearchRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      const q = searchDraft.trim();
      if (q !== filtersRef.current.q) applyFilters({ ...filtersRef.current, q });
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [applyFilters, searchDraft]);

  const clearFilters = useCallback((): void => {
    const cleared = store.reset();
    filtersRef.current = cleared;
    setFilters(cleared);
    setSearchDraftState("");
    publishSelection(new Set());
    scheduleRefresh(true, false);
  }, [publishSelection, scheduleRefresh, store]);

  const toggleSelected = useCallback((id: number, checked: boolean): void => {
    if (bulkBusy || !itemsRef.current.some((item) => item.id === id)) return;
    const next = new Set(selectedRef.current);
    if (checked) next.add(id);
    else next.delete(id);
    publishSelection(next);
  }, [bulkBusy, publishSelection]);

  const toggleAll = useCallback((checked: boolean): void => {
    if (bulkBusy) return;
    const next = new Set(selectedRef.current);
    for (const item of itemsRef.current) {
      if (checked) next.add(item.id);
      else next.delete(item.id);
    }
    publishSelection(next);
  }, [bulkBusy, publishSelection]);

  const clearSelection = useCallback((): void => publishSelection(new Set()), [publishSelection]);

  const updateRow = useCallback((id: number, patch: RowPatch, wire: Record<string, unknown>): void => {
    if (!active()) return;
    const previous = itemsRef.current.find((item) => item.id === id);
    if (previous === undefined) return;
    publishItems(itemsRef.current.map((item) => item.id === id ? { ...item, ...patch } : item));
    void api.updateItem(id, wire).catch((caught: unknown) => {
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
  }, [active, failAuthentication, publishItems]);

  const bulkApply = useCallback((patch: BulkPatch, description: string): void => {
    if (!active() || bulkBusy || selectedRef.current.size === 0) return;
    const ids = [...selectedRef.current];
    setBulkBusy(true);
    setNotice(`Updating ${itemCount(ids.length)}…`);
    void (async () => {
      let updated = 0;
      try {
        for (let start = 0; start < ids.length; start += BULK_CHUNK) {
          await api.bulkUpdateItems(ids.slice(start, start + BULK_CHUNK), patch);
          updated += Math.min(BULK_CHUNK, ids.length - start);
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
  }, [active, bulkBusy, failAuthentication, scheduleRefresh]);

  const exportingRef = useRef(false);
  const exportCsv = useCallback((): void => {
    if (!active() || exportingRef.current) return;
    exportingRef.current = true;
    setExporting(true);
    void (async () => {
      const today = localToday();
      const query = listFiltersToQuery(filtersRef.current, today);
      const rows: TableItem[] = [];
      const seen = new Set<number>();
      const cursors = new Set<string>();
      let cursor: string | null = null;
      let capped = false;
      try {
        do {
          const params: Record<string, string | number> = { ...query, limit: EXPORT_PAGE_SIZE };
          if (cursor !== null) params.cursor = cursor;
          const page = tablePageFromResponse(await api.listItems(params));
          if (page === null) throw new Error(LIST_DATA_ERROR);
          for (const item of page.items) {
            if (seen.has(item.id)) continue;
            seen.add(item.id);
            rows.push(item);
          }
          cursor = page.nextCursor;
          if (cursor !== null && cursors.has(cursor)) throw new Error(LIST_PAGINATION_ERROR);
          if (cursor !== null) cursors.add(cursor);
          if (rows.length >= CSV_EXPORT_CAP) {
            capped = cursor !== null || rows.length > CSV_EXPORT_CAP;
            break;
          }
        } while (cursor !== null && active());
        if (!active()) return;
        const exported = rows.slice(0, CSV_EXPORT_CAP);
        downloadText(buildCsv(exported), csvFilename(today), "text/csv;charset=utf-8");
        toast.success(
          `Exported ${itemCount(exported.length)}`,
          capped ? `Export is capped at ${CSV_EXPORT_CAP} rows; narrow the filters to export the rest.` : undefined,
        );
      } catch (caught: unknown) {
        if (!active() || failAuthentication(caught)) return;
        toast.error("Export failed", caught instanceof Error && (caught.message === LIST_DATA_ERROR || caught.message === LIST_PAGINATION_ERROR)
          ? caught.message
          : safeErrorMessage(caught));
      } finally {
        exportingRef.current = false;
        if (mountedRef.current) setExporting(false);
      }
    })();
  }, [active, failAuthentication]);

  useEffect(() => {
    void (async () => {
      const [participantResult, labelResult] = await Promise.allSettled([api.listParticipants(), api.listLabels()]);
      if (!active()) return;
      if (participantResult.status === "rejected" && failAuthentication(participantResult.reason)) return;
      if (labelResult.status === "rejected" && failAuthentication(labelResult.reason)) return;

      const nextParticipants = participantResult.status === "fulfilled"
        ? participantsFromResponse(participantResult.value)
        : null;
      const nextLabels = labelResult.status === "fulfilled" ? labelsFromResponse(labelResult.value) : null;
      setParticipants(nextParticipants ?? []);
      setLabels(nextLabels ?? []);
      if (nextParticipants === null || nextLabels === null) setNotice(LIST_FILTER_ERROR);

      let nextFilters = filtersRef.current;
      const assigneeValid = nextParticipants === null
        || nextFilters.assignee === ""
        || nextFilters.assignee === "unassigned"
        || nextParticipants.some((participant) => String(participant.id) === nextFilters.assignee);
      const labelValid = nextLabels === null
        || nextFilters.label === ""
        || nextLabels.some((label) => label.name === nextFilters.label);
      if (!assigneeValid || !labelValid) {
        nextFilters = store.set({
          ...nextFilters,
          assignee: assigneeValid ? nextFilters.assignee : "",
          label: labelValid ? nextFilters.label : "",
        });
        filtersRef.current = nextFilters;
        setFilters(nextFilters);
      }
      scheduleRefresh(true, false);
    })();
  }, [active, failAuthentication, scheduleRefresh, store]);

  const initialGenerationRef = useRef(refreshGeneration);
  useEffect(() => {
    if (refreshGeneration === initialGenerationRef.current) return;
    initialGenerationRef.current = refreshGeneration;
    scheduleRefresh(true, true);
  }, [refreshGeneration, scheduleRefresh]);

  useEffect(() => () => {
    mountedRef.current = false;
    intentTokenRef.current += 1;
    queuedRef.current = null;
  }, []);

  return {
    items,
    participants,
    labels,
    filters,
    selected,
    nextCursor,
    canLoadMore: nextCursor !== null && !paginationTerminated,
    loading,
    loadingMore,
    bulkBusy,
    exporting,
    error,
    notice,
    setFilter,
    setSearchDraft,
    searchDraft,
    clearFilters,
    toggleSelected,
    toggleAll,
    clearSelection,
    updateRow,
    bulkApply,
    exportCsv,
    loadMore: () => {
      if (!paginationTerminatedRef.current && nextCursorRef.current !== null) scheduleRefresh(false, true);
    },
    retry: () => scheduleRefresh(true, true),
  };
}

/** Save text as a file via a temporary object URL and `<a download>`. */
function downloadText(text: string, filename: string, type: string): void {
  // A BOM makes Excel read the file as UTF-8 instead of the system codepage.
  const blob = new Blob(["\uFEFF", text], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = "none";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
