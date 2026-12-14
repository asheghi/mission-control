import type { ListFilterStore } from "../filters/types";
import type { ListFilters, ListLabel, ListParticipant, TableItem } from "../types";

export interface RefreshIntent {
  readonly reset: boolean;
  readonly preserveSelection: boolean;
  readonly token: number;
}

export type ScheduleRefresh = (reset: boolean, preserveSelection: boolean) => void;

/**
 * What the list's sub-hooks share: refs that outlive renders, state setters,
 * and the helpers built on them. Every member is stable across renders, so a
 * sub-hook may list them as callback/effect dependencies.
 */
export interface ListCore {
  store: ListFilterStore;
  mountedRef: { current: boolean };
  terminalRef: { current: boolean };
  intentTokenRef: { current: number };
  runningRef: { current: boolean };
  queuedRef: { current: RefreshIntent | null };
  loadedRef: { current: boolean };
  itemsRef: { current: readonly TableItem[] };
  seenIdsRef: { current: Set<number> };
  selectedRef: { current: Set<number> };
  nextCursorRef: { current: string | null };
  cursorHistoryRef: { current: Map<string, Set<string>> };
  paginationTerminatedRef: { current: boolean };
  filtersRef: { current: ListFilters };
  setLoading: (value: boolean) => void;
  setLoadingMore: (value: boolean) => void;
  setBulkBusy: (value: boolean) => void;
  setExporting: (value: boolean) => void;
  setError: (value: string) => void;
  setNotice: (value: string) => void;
  setNextCursor: (value: string | null) => void;
  setPaginationTerminated: (value: boolean) => void;
  setFilters: (value: ListFilters) => void;
  setSearchDraft: (value: string) => void;
  setParticipants: (value: readonly ListParticipant[]) => void;
  setLabels: (value: readonly ListLabel[]) => void;
  active: () => boolean;
  failAuthentication: (caught: unknown) => boolean;
  publishItems: (next: readonly TableItem[]) => void;
  publishSelection: (next: Set<number>) => void;
  terminatePagination: (message: string) => void;
}
