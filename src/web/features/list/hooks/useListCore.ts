import { useCallback, useMemo, useRef, useState } from "preact/hooks";
import { isTerminalAuthError } from "../../../public-errors/isTerminalAuthError";
import { createListFilterStore } from "../filters/createListFilterStore";
import type { ListFilterStore } from "../filters/types";
import type { ListFilters, ListLabel, ListParticipant, ListViewProps, TableItem } from "../types";
import type { ListCore, RefreshIntent } from "./types";

/** Everything `useList` renders, as plain values. */
export interface ListValues {
  items: readonly TableItem[];
  participants: readonly ListParticipant[];
  labels: readonly ListLabel[];
  filters: ListFilters;
  searchDraft: string;
  selected: ReadonlySet<number>;
  nextCursor: string | null;
  paginationTerminated: boolean;
  loading: boolean;
  loadingMore: boolean;
  bulkBusy: boolean;
  exporting: boolean;
  error: string;
  notice: string;
}

/** Refs, state, and the small helpers every other list hook builds on. */
export function useListCore({ onAuthenticationFailure }: ListViewProps): { core: ListCore; values: ListValues } {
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
  const [searchDraft, setSearchDraft] = useState(initialFilters.q);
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

  // Every member is a ref, a state setter, or a `useCallback([])` result, so
  // the object is built once and its identity is safe as a hook dependency.
  const core = useMemo<ListCore>(() => ({
    store, mountedRef, terminalRef, intentTokenRef, runningRef, queuedRef, loadedRef, itemsRef, seenIdsRef,
    selectedRef, nextCursorRef, cursorHistoryRef, paginationTerminatedRef, filtersRef,
    setLoading, setLoadingMore, setBulkBusy, setExporting, setError, setNotice, setNextCursor,
    setPaginationTerminated, setFilters, setSearchDraft, setParticipants, setLabels,
    active, failAuthentication, publishItems, publishSelection, terminatePagination,
  }), []);
  const values: ListValues = {
    items, participants, labels, filters, searchDraft, selected, nextCursor, paginationTerminated,
    loading, loadingMore, bulkBusy, exporting, error, notice,
  };
  return { core, values };
}
