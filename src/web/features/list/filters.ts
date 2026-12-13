// The All-work list's filter state: what lives in the URL hash, what falls back
// to local storage, and how a filter set becomes a `GET /api/items` query.
//
// Pure functions plus one small store, so the hash format and the query
// mapping are unit-tested without a browser. The format is a superset of the
// legacy `ui-state.js` one (`status`, `type`, `assignee`, `label`, `q`) with
// one addition: `due=overdue`, which the command palette links to and which
// becomes `dueBefore=<local today>` on the wire.
import { WORK_ITEM_TYPES } from "../../../domain/types";
import { LIST_STATUSES } from "./types";
import type { ListFilters } from "./types";

export const LIST_FILTER_KEYS = ["status", "type", "assignee", "label", "q", "due"] as const satisfies readonly (keyof ListFilters)[];
export const DUE_FILTERS = ["overdue"] as const;
export const LIST_HASH_PREFIX = "#/list";
const STORAGE_KEY = "workboard.filters";
const MAX_VALUE_LENGTH = 256;

export function emptyListFilters(): ListFilters {
  return { status: "", type: "", assignee: "", label: "", q: "", due: "" };
}

function clean(record: unknown): ListFilters {
  const filters = emptyListFilters();
  if (record === null || typeof record !== "object") return filters;
  const source = record as Record<string, unknown>;
  for (const key of LIST_FILTER_KEYS) {
    const value = source[key];
    if (typeof value === "string") filters[key] = value.slice(0, MAX_VALUE_LENGTH);
  }
  return filters;
}

/**
 * Drop values the API would reject (an unknown status, type, or due filter)
 * so a stale bookmark falls back to "all" for that one facet instead of
 * failing the whole request. Assignee and label are validated against the
 * directory later, once it has loaded.
 */
export function sanitizeListFilters(filters: ListFilters): ListFilters {
  return {
    ...filters,
    status: filters.status === "" || LIST_STATUSES.some((status) => status === filters.status) ? filters.status : "",
    type: filters.type === "" || (WORK_ITEM_TYPES as readonly string[]).includes(filters.type) ? filters.type : "",
    due: filters.due === "" || (DUE_FILTERS as readonly string[]).includes(filters.due) ? filters.due : "",
  };
}

/** `#/list?status=doing&due=overdue` for the non-empty filters, in a stable key order. */
export function encodeListFiltersHash(filters: ListFilters): string {
  const params = new URLSearchParams();
  for (const key of LIST_FILTER_KEYS) {
    const value = key === "q" ? filters[key] : filters[key].trim();
    if (value !== "") params.set(key, value);
  }
  const query = params.toString();
  return query === "" ? LIST_HASH_PREFIX : `${LIST_HASH_PREFIX}?${query}`;
}

/** The filter set named by a `#…?key=value` hash; unknown keys are ignored. */
export function parseListFiltersHash(hash: string): ListFilters {
  const separator = hash.indexOf("?");
  if (separator === -1) return emptyListFilters();
  const params = new URLSearchParams(hash.slice(separator + 1));
  const record: Record<string, string> = {};
  for (const key of LIST_FILTER_KEYS) {
    const value = params.get(key);
    if (value !== null) record[key] = value;
  }
  return clean(record);
}

export function hasActiveListFilters(filters: ListFilters): boolean {
  return LIST_FILTER_KEYS.some((key) => filters[key].trim() !== "");
}

/** How many facets (not counting search) narrow the list. */
export function activeFacetCount(filters: ListFilters): number {
  return (["status", "type", "assignee", "label", "due"] as const).filter((key) => filters[key] !== "").length;
}

/**
 * The `GET /api/items` query for a filter set. `today` is the user's local
 * calendar date: "overdue" means due strictly before it (the server also
 * limits `dueBefore` to unfinished work).
 */
export function listFiltersToQuery(filters: ListFilters, today: string): Record<string, string> {
  const query: Record<string, string> = {};
  if (filters.status !== "") query.status = filters.status;
  if (filters.type !== "") query.type = filters.type;
  if (filters.assignee !== "") query.assignee = filters.assignee;
  if (filters.label !== "") query.label = filters.label;
  const q = filters.q.trim();
  if (q !== "") query.q = q;
  if (filters.due === "overdue") query.dueBefore = today;
  return query;
}

interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}
interface HistoryLike {
  readonly state: unknown;
  replaceState: (state: unknown, unused: string, url: string) => void;
}
interface LocationLike {
  readonly hash: string;
}

export interface ListFilterStore {
  load: () => ListFilters;
  set: (filters: ListFilters) => ListFilters;
  reset: () => ListFilters;
}

function readStored(storage: StorageLike | undefined): ListFilters {
  if (storage === undefined) return emptyListFilters();
  try {
    const raw = storage.getItem(STORAGE_KEY);
    return raw === null || raw === "" ? emptyListFilters() : clean(JSON.parse(raw));
  } catch {
    return emptyListFilters();
  }
}

function browserGlobal<T>(read: () => T): T | undefined {
  try {
    return typeof window === "undefined" ? undefined : read();
  } catch {
    return undefined;
  }
}

/**
 * Bind filters to the hash (canonical, shareable) with storage as the
 * fallback for a bare `#/list`. Writes use `history.replaceState`, which
 * neither adds a history entry nor fires `hashchange` — the shell keys the
 * view on the hash, so a `location.hash =` write would remount it mid-typing.
 */
export function createListFilterStore(env: {
  location?: LocationLike | undefined;
  history?: HistoryLike | undefined;
  storage?: StorageLike | undefined;
} = {
  location: browserGlobal(() => window.location),
  history: browserGlobal(() => window.history),
  storage: browserGlobal(() => window.localStorage),
}): ListFilterStore {
  const { location, history, storage } = env;
  const persist = (filters: ListFilters): void => {
    try {
      storage?.setItem(STORAGE_KEY, JSON.stringify(filters));
    } catch {
      // Private mode or a full quota: the hash still carries the state.
    }
  };
  const replace = (filters: ListFilters): void => {
    persist(filters);
    if (location === undefined || history === undefined) return;
    const target = encodeListFiltersHash(filters);
    if (location.hash !== target) history.replaceState(history.state ?? null, "", target);
  };
  return {
    load() {
      const hash = location?.hash ?? "";
      if (hash.includes("?")) {
        const fromHash = sanitizeListFilters(parseListFiltersHash(hash));
        persist(fromHash);
        return fromHash;
      }
      const stored = sanitizeListFilters(readStored(storage));
      if (hasActiveListFilters(stored)) replace(stored);
      return stored;
    },
    set(filters) {
      const next = sanitizeListFilters(clean(filters));
      replace(next);
      return next;
    },
    reset() {
      const next = emptyListFilters();
      replace(next);
      return next;
    },
  };
}
