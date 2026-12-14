import type { ListFilters } from "../types";
import { cleanListFilters } from "./cleanListFilters";
import { emptyListFilters } from "./emptyListFilters";
import { encodeListFiltersHash } from "./encodeListFiltersHash";
import { hasActiveListFilters } from "./hasActiveListFilters";
import { parseListFiltersHash } from "./parseListFiltersHash";
import { sanitizeListFilters } from "./sanitizeListFilters";
import type { HistoryLike, ListFilterStore, LocationLike, StorageLike } from "./types";

const STORAGE_KEY = "workboard.filters";

function readStored(storage: StorageLike | undefined): ListFilters {
  if (storage === undefined) return emptyListFilters();
  try {
    const raw = storage.getItem(STORAGE_KEY);
    return raw === null || raw === "" ? emptyListFilters() : cleanListFilters(JSON.parse(raw));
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
      const next = sanitizeListFilters(cleanListFilters(filters));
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
