// URL/hash-backed list filters.
import { describe, expect, test } from "bun:test";
import { FILTER_KEYS } from "../../../../src/web/ui-state/FILTER_KEYS";
import { createFilterStore } from "../../../../src/web/ui-state/createFilterStore";
import { emptyFilters } from "../../../../src/web/ui-state/emptyFilters";
import { encodeListHash } from "../../../../src/web/ui-state/encodeListHash";
import { hasActiveFilters } from "../../../../src/web/ui-state/hasActiveFilters";
import { parseListFilters } from "../../../../src/web/ui-state/parseListFilters";
import { readStoredFilters } from "../../../../src/web/ui-state/readStoredFilters";
import { writeStoredFilters } from "../../../../src/web/ui-state/writeStoredFilters";
import type { FilterHistory, FilterLocation, FilterStorage, ListFilters } from "../../../../src/web/ui-state/types";

class FakeStorage implements FilterStorage {
  readonly map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
}

interface FakeWindow {
  readonly location: FilterLocation;
  readonly history: FilterHistory;
  hash(): string;
  readonly pushed: string[];
  readonly replaced: string[];
}

function fakeWindow(initialHash = "#/list"): FakeWindow {
  let hash = initialHash;
  const pushed: string[] = [];
  const replaced: string[] = [];
  const location: FilterLocation = {
    get hash() {
      return hash;
    },
    set hash(value: string) {
      hash = value;
      pushed.push(value);
    },
  };
  const history: FilterHistory = {
    state: null,
    replaceState(_state: unknown, _title: string, url: string) {
      replaced.push(url);
      hash = url;
    },
  };
  return { location, history, hash: () => hash, pushed, replaced };
}

const filters = (partial: Partial<ListFilters>): ListFilters => ({ ...emptyFilters(), ...partial });

describe("list filter encoding", () => {
  test("the filter keys are the documented set", () => {
    expect(FILTER_KEYS).toEqual(["status", "type", "assignee", "label", "q"]);
  });


  test("a round trip preserves every filter", () => {
    const full = { status: "doing", type: "bug", assignee: "7", label: "backend", q: "parse retry" };
    const hash = encodeListHash(full);
    expect(hash).toBe("#/list?status=doing&type=bug&assignee=7&label=backend&q=parse+retry");
    expect(parseListFilters(hash)).toEqual(full);
  });

  test("empty filters produce a clean hash", () => {
    expect(encodeListHash(emptyFilters())).toBe("#/list");
    expect(encodeListHash({})).toBe("#/list");
    expect(encodeListHash(null)).toBe("#/list");
    expect(hasActiveFilters(emptyFilters())).toBe(false);
    expect(hasActiveFilters(filters({ q: "x" }))).toBe(true);
    expect(hasActiveFilters(null)).toBe(false);
  });

  test("only non-empty filters are encoded", () => {
    expect(encodeListHash({ status: "", assignee: "unassigned", label: "", q: "" })).toBe("#/list?assignee=unassigned");
  });

  test("the type filter is encoded, restored, and cleared like any other", () => {
    // `type` is one of the five keys, and this asserts it is treated exactly like
    // the rest: encoded when set, absent when empty, and counted as an active
    // filter so "Clear filters" appears.
    expect(encodeListHash(filters({ type: "bug" }))).toBe("#/list?type=bug");
    expect(encodeListHash(filters({ status: "doing" }))).not.toContain("type");
    expect(hasActiveFilters(filters({ type: "bug" }))).toBe(true);
    expect(hasActiveFilters(filters({ type: "" }))).toBe(false);
    // The encoder trims and drops an all-whitespace value, so a stray space can
    // never produce a dangling `type=` parameter. `parseListFilters` reads
    // verbatim and does not rewrite — the list's own validation is what refuses a
    // value it does not recognise.
    expect(encodeListHash(filters({ type: "  " }))).toBe("#/list");
    expect(parseListFilters("#/list?type=").type).toBe("");
    expect(parseListFilters("#/list?type=%20bug%20").type).toBe(" bug ");
  });

  test("a hash without a query yields empty filters", () => {
    expect(parseListFilters("#/list")).toEqual(emptyFilters());
    expect(parseListFilters("#/board")).toEqual(emptyFilters());
    expect(parseListFilters("#/item/12")).toEqual(emptyFilters());
    expect(parseListFilters("")).toEqual(emptyFilters());
    expect(parseListFilters(undefined)).toEqual(emptyFilters());
    expect(parseListFilters(42)).toEqual(emptyFilters());
  });

  test("unknown keys are ignored and long queries are bounded", () => {
    expect(parseListFilters("#/list?status=done&bogus=1&constructor=2")).toEqual(filters({ status: "done" }));
    const long = parseListFilters(`#/list?q=${"a".repeat(500)}`);
    expect(FILTER_KEYS).toContain("q");
    expect(long.q.length).toBe(256);
  });

  test("a hostile hash cannot inject extra filter keys", () => {
    const parsed = parseListFilters("#/list?__proto__=x&status=todo");
    expect(Object.keys(parsed).sort()).toEqual(["assignee", "label", "q", "status", "type"]);
    expect(parsed.status).toBe("todo");
  });

  test("stored filters survive a storage round trip", () => {
    const storage = new FakeStorage();
    expect(readStoredFilters(storage)).toEqual(emptyFilters());
    writeStoredFilters(storage, filters({ status: "blocked", q: "crash" }));
    expect(readStoredFilters(storage)).toEqual(filters({ status: "blocked", q: "crash" }));
  });

  test("malformed and hostile storage values fall back to empty filters", () => {
    const storage = new FakeStorage();
    storage.map.set("workboard.filters", "{not json");
    expect(readStoredFilters(storage)).toEqual(emptyFilters());
    storage.map.set("workboard.filters", "null");
    expect(readStoredFilters(storage)).toEqual(emptyFilters());
    storage.map.set("workboard.filters", JSON.stringify({ status: 42, q: null, label: "ok" }));
    expect(readStoredFilters(storage)).toEqual(filters({ label: "ok" }));
    expect(readStoredFilters(undefined)).toEqual(emptyFilters());

    const hostile: FilterStorage = {
      getItem() {
        throw new Error("storage disabled");
      },
      setItem() {
        throw new Error("storage disabled");
      },
    };
    expect(readStoredFilters(hostile)).toEqual(emptyFilters());
    expect(writeStoredFilters(hostile, emptyFilters())).toBe(false);
  });
});

describe("createFilterStore", () => {
  test("restores from the URL hash and persists it as the fallback", () => {
    const win = fakeWindow("#/list?status=doing&q=parse");
    const storage = new FakeStorage();
    const store = createFilterStore({ location: win.location, history: win.history, storage });
    expect(store.load()).toEqual(filters({ status: "doing", q: "parse" }));
    expect(readStoredFilters(storage)).toEqual(filters({ status: "doing", q: "parse" }));
  });

  test("falls back to storage when the hash carries no query", () => {
    const win = fakeWindow("#/list");
    const storage = new FakeStorage();
    writeStoredFilters(storage, filters({ status: "blocked" }));
    const store = createFilterStore({ location: win.location, history: win.history, storage });
    expect(store.load()).toEqual(filters({ status: "blocked" }));
  });

  test("set() rewrites the URL in place, leaving location.hash untouched (no hashchange)", () => {
    const win = fakeWindow("#/list");
    const store = createFilterStore({ location: win.location, history: win.history, storage: new FakeStorage() });
    store.set(filters({ status: "doing", q: "reconnect" }));
    // The URL is updated the way the browser address bar shows it...
    expect(win.replaced).toEqual(["#/list?status=doing&q=reconnect"]);
    // ...but location.hash is never assigned, so no hashchange fires and the
    // router does not remount the view out from under the user's cursor.
    expect(win.pushed).toEqual([]);
  });

  test("set() replaces the URL without adding history; commit() pushes one", () => {
    const win = fakeWindow("#/list");
    const storage = new FakeStorage();
    const store = createFilterStore({ location: win.location, history: win.history, storage });

    store.set(filters({ q: "typing" }));
    expect(win.hash()).toBe("#/list?q=typing");
    expect(win.pushed).toEqual([]); // no hashchange → no remount mid-typing
    expect(win.replaced).toEqual(["#/list?q=typing"]);
    expect(readStoredFilters(storage)).toEqual(filters({ q: "typing" }));

    store.commit(filters({ status: "doing" }));
    expect(win.pushed).toEqual(["#/list?status=doing"]); // deliberate change
    expect(readStoredFilters(storage)).toEqual(filters({ status: "doing" }));

    store.commit(filters({ status: "doing" })); // unchanged → no push
    expect(win.pushed).toEqual(["#/list?status=doing"]);
  });

  test("reset() clears the URL, storage, and filter state", () => {
    const win = fakeWindow("#/list?status=done&label=ops");
    const storage = new FakeStorage();
    const store = createFilterStore({ location: win.location, history: win.history, storage });
    store.load();
    expect(store.reset()).toEqual(emptyFilters());
    expect(win.hash()).toBe("#/list");
    expect(readStoredFilters(storage)).toEqual(emptyFilters());
    expect(store.hasHashQuery()).toBe(false);
  });

  test("a fully filtered URL reloads identically (reload restore)", () => {
    const storage = new FakeStorage();
    const first = fakeWindow("#/list");
    createFilterStore({ location: first.location, history: first.history, storage }).commit({
      status: "blocked",
      type: "task",
      assignee: "unassigned",
      label: "urgent",
      q: "timeout",
    });
    // Simulate F5 at the committed URL: a new page, same hash, same storage.
    const reloaded = fakeWindow(first.hash());
    const store = createFilterStore({ location: reloaded.location, history: reloaded.history, storage });
    expect(store.load()).toEqual({ status: "blocked", type: "task", assignee: "unassigned", label: "urgent", q: "timeout" });
  });

  test("onChange fires with the normalized filter set", () => {
    const win = fakeWindow("#/list");
    const seen: ListFilters[] = [];
    const store = createFilterStore({
      location: win.location,
      history: win.history,
      storage: new FakeStorage(),
      onChange: (next: ListFilters) => seen.push(next),
    });
    store.set({ ...filters({}), q: "  spaced  " });
    expect(seen).toEqual([filters({ q: "  spaced  " })]);
  });

  test("works without a location or history available", () => {
    const store = createFilterStore({ location: undefined, history: undefined, storage: new FakeStorage() });
    expect(store.load()).toEqual(emptyFilters());
    expect(store.set(filters({ q: "x" }))).toEqual(filters({ q: "x" }));
    expect(store.commit(emptyFilters())).toEqual(emptyFilters());
  });
});

