import { emptyFilters } from "./emptyFilters";
import { encodeListHash } from "./encodeListHash";
import { filtersFromRecord } from "./filtersFromRecord";
import { hasActiveFilters } from "./hasActiveFilters";
import { parseListFilters } from "./parseListFilters";
import { readStoredFilters } from "./readStoredFilters";
import type { FilterHistory, FilterLocation, FilterStorage, FilterStore, FilterStoreOptions } from "./types";
import { writeStoredFilters } from "./writeStoredFilters";

// Browser defaults, resolved lazily inside function bodies (never at module
// scope) so importing this module outside a page cannot throw.
function defaultLocation(): FilterLocation | undefined {
  try {
    return typeof window !== "undefined" ? window.location : undefined;
  } catch {
    return undefined;
  }
}

function defaultHistory(): FilterHistory | undefined {
  try {
    return typeof window !== "undefined" ? window.history : undefined;
  } catch {
    return undefined;
  }
}

function defaultStorage(): FilterStorage | undefined {
  try {
    return typeof localStorage !== "undefined" ? localStorage : undefined;
  } catch {
    return undefined; // storage can throw on access in hardened browsers
  }
}

/**
 * Bind the list view's filter state to the URL hash (canonical, shareable,
 * restored on reload) with local storage as a fallback for a bare `#/list`.
 * A clean URL follows an explicit reset; otherwise the stored filters come
 * back so a reload never silently widens the list the user was looking at.
 */
export function createFilterStore({
  location = defaultLocation(),
  history = defaultHistory(),
  storage = defaultStorage(),
  onChange = () => undefined,
}: FilterStoreOptions = {}): FilterStore {
  const currentHash = (): string => location?.hash ?? "";

  function persist(filters: unknown): void {
    writeStoredFilters(storage, filters);
  }

  function replace(filters: unknown): void {
    persist(filters);
    if (!location || !history) return;
    const target = encodeListHash(filters);
    if (currentHash() === target) return;
    // history.replaceState rewrites the URL without adding a history entry and
    // without firing hashchange — unlike `location.hash =` and unlike
    // `location.replace()`, which both do. In-flight typing therefore keeps its
    // focus: the router never remounts the view mid-keystroke.
    history.replaceState(history.state ?? null, "", target);
  }

  const store: FilterStore = {
    load() {
      const hash = currentHash();
      const fromHash = parseListFilters(hash);
      if (hash.includes("?")) {
        persist(fromHash); // the URL wins and becomes the new fallback
        return fromHash;
      }
      const stored = readStoredFilters(storage);
      return hasActiveFilters(stored) ? stored : fromHash;
    },
    set(filters) {
      const next = filtersFromRecord(filters);
      replace(next);
      onChange(next);
      return next;
    },
    commit(filters) {
      const next = filtersFromRecord(filters);
      persist(next);
      if (location) {
        const target = encodeListHash(next);
        if (currentHash() !== target) location.hash = target;
      }
      onChange(next);
      return next;
    },
    reset() {
      return store.set(emptyFilters());
    },
    hasHashQuery() {
      return currentHash().includes("?");
    },
  };
  return store;
}
