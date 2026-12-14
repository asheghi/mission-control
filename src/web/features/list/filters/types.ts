import type { ListFilters } from "../types";

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

export interface HistoryLike {
  readonly state: unknown;
  replaceState: (state: unknown, unused: string, url: string) => void;
}

export interface LocationLike {
  readonly hash: string;
}

export interface ListFilterStore {
  load: () => ListFilters;
  set: (filters: ListFilters) => ListFilters;
  reset: () => ListFilters;
}
