// Pure helpers behind the redesigned All-work table: hash filters (incl. the
// palette's `due=overdue`), the API query they produce, the planning-field
// parser, compact timestamps, and the CSV export.
import { describe, expect, test } from "bun:test";
import { buildCsv } from "../../../src/web/features/list/csv/buildCsv";
import { csvCell } from "../../../src/web/features/list/csv/csvCell";
import { csvFilename } from "../../../src/web/features/list/csv/csvFilename";
import { CSV_COLUMNS } from "../../../src/web/features/list/csv/CSV_COLUMNS";
import { planningFromValue } from "../../../src/web/features/list/data/planningFromValue";
import { tablePageFromResponse } from "../../../src/web/features/list/data/tablePageFromResponse";
import { activeFacetCount } from "../../../src/web/features/list/filters/activeFacetCount";
import { createListFilterStore } from "../../../src/web/features/list/filters/createListFilterStore";
import { emptyListFilters } from "../../../src/web/features/list/filters/emptyListFilters";
import { encodeListFiltersHash } from "../../../src/web/features/list/filters/encodeListFiltersHash";
import { hasActiveListFilters } from "../../../src/web/features/list/filters/hasActiveListFilters";
import { listFiltersToQuery } from "../../../src/web/features/list/filters/listFiltersToQuery";
import { parseListFiltersHash } from "../../../src/web/features/list/filters/parseListFiltersHash";
import { sanitizeListFilters } from "../../../src/web/features/list/filters/sanitizeListFilters";
import { compactRelativeTime } from "../../../src/web/features/list/compactRelativeTime";
import type { TableItem } from "../../../src/web/features/list/types";

describe("list filter hash", () => {
  test("round-trips every facet in a stable order", () => {
    const filters = { ...emptyListFilters(), status: "blocked", type: "bug", assignee: "3", label: "ui kit", q: "parse & go", due: "overdue" };
    const hash = encodeListFiltersHash(filters);
    expect(hash).toBe("#/list?status=blocked&type=bug&assignee=3&label=ui+kit&q=parse+%26+go&due=overdue");
    const more = { ...filters, status: "todo,doing", priority: "0,1", created: "7d", updated: "2026-12-01..2026-12-05", sort: "-due" };
    expect(parseListFiltersHash(encodeListFiltersHash(more))).toEqual(more);
    expect(parseListFiltersHash(hash)).toEqual(filters);
  });

  test("an empty filter set is the bare route, and unknown keys are ignored", () => {
    expect(encodeListFiltersHash(emptyListFilters())).toBe("#/list");
    expect(parseListFiltersHash("#/list")).toEqual(emptyListFilters());
    expect(parseListFiltersHash("#/list?foo=1&due=overdue")).toEqual({ ...emptyListFilters(), due: "overdue" });
  });

  test("the palette link parses to the overdue filter", () => {
    expect(parseListFiltersHash("#/list?due=overdue").due).toBe("overdue");
  });

  test("sanitize drops values the API would reject, one facet at a time", () => {
    const stale = { status: "archived", type: "epic", priority: "9", assignee: "7", label: "x", q: "q", due: "someday", created: "2026-02-30..", updated: "2026-12-05..2026-12-01", sort: "-color" };
    expect(sanitizeListFilters(stale)).toEqual({ ...emptyListFilters(), assignee: "7", label: "x", q: "q" });
    // A comma list keeps its valid members, deduplicated.
    expect(sanitizeListFilters({ ...emptyListFilters(), status: "todo,nope,todo,done", priority: "3,0" }))
      .toEqual({ ...emptyListFilters(), status: "todo,done", priority: "3,0" });
  });

  test("active-filter helpers", () => {
    expect(hasActiveListFilters(emptyListFilters())).toBe(false);
    expect(hasActiveListFilters({ ...emptyListFilters(), q: "x" })).toBe(true);
    expect(activeFacetCount({ ...emptyListFilters(), q: "x", status: "todo", due: "overdue" })).toBe(2);
    // Sorting reorders; it does not narrow.
    expect(hasActiveListFilters({ ...emptyListFilters(), sort: "title" })).toBe(false);
  });
});

describe("listFiltersToQuery", () => {
  test("maps overdue to dueBefore=today and omits empty facets", () => {
    expect(listFiltersToQuery({ ...emptyListFilters(), due: "overdue", status: "doing", q: "  hi " }, "2026-12-13"))
      .toEqual({ status: "doing", q: "hi", dueBefore: "2026-12-13" });
    expect(listFiltersToQuery(emptyListFilters(), "2026-12-13")).toEqual({});
  });
});

describe("createListFilterStore", () => {
  function env(hash: string) {
    const data = new Map<string, string>();
    const location = { hash };
    const writes: string[] = [];
    return {
      location,
      writes,
      data,
      history: { state: null, replaceState: (_s: unknown, _u: string, url: string) => { writes.push(url); location.hash = url; } },
      storage: { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value); } },
    };
  }

  test("the hash wins over storage and becomes the new fallback", () => {
    const e = env("#/list?due=overdue&status=nope");
    e.data.set("workboard.filters", JSON.stringify({ status: "done" }));
    const store = createListFilterStore(e);
    expect(store.load()).toEqual({ ...emptyListFilters(), due: "overdue" });
    expect((JSON.parse(e.data.get("workboard.filters")!) as { due: string }).due).toBe("overdue");
  });

  test("a bare route restores stored filters and reflects them in the URL", () => {
    const e = env("#/list");
    e.data.set("workboard.filters", JSON.stringify({ status: "todo" }));
    const store = createListFilterStore(e);
    expect(store.load().status).toBe("todo");
    expect(e.writes).toEqual(["#/list?status=todo"]);
  });

  test("set and reset write the hash with replaceState", () => {
    const e = env("#/list");
    const store = createListFilterStore(e);
    store.set({ ...emptyListFilters(), label: "web" });
    expect(e.location.hash).toBe("#/list?label=web");
    expect(store.reset()).toEqual(emptyListFilters());
    expect(e.location.hash).toBe("#/list");
  });

  test("works without a browser", () => {
    const store = createListFilterStore({});
    expect(store.load()).toEqual(emptyListFilters());
    expect(store.set({ ...emptyListFilters(), q: "x" }).q).toBe("x");
  });
});

describe("planning fields", () => {
  const core = { id: 1, title: "t", status: "todo", type: "bug", backlogPosition: 0, priority: 1, labels: [], assignee: null };

  test("missing fields mean not set", () => {
    expect(planningFromValue(core)).toEqual({ dueDate: null, estimate: null, createdAt: null, updatedAt: null, closedAt: null });
  });

  test("reads valid values", () => {
    const value = { ...core, dueDate: "2026-12-01", estimate: 5, createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-02T00:00:00.000Z", closedAt: null };
    expect(planningFromValue(value)).toEqual({ dueDate: "2026-12-01", estimate: 5, createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-02T00:00:00.000Z", closedAt: null });
  });

  test("a malformed field rejects the whole page", () => {
    for (const [field, value] of [["dueDate", "12/01/2026"], ["dueDate", 5], ["estimate", -1], ["estimate", 1.5], ["estimate", "3"], ["updatedAt", "not a date"]] as const) {
      expect(planningFromValue({ ...core, [field]: value }), `${field}=${String(value)}`).toBeNull();
      expect(tablePageFromResponse({ data: [core, { ...core, id: 2, [field]: value }], meta: { nextCursor: null } })).toBeNull();
    }
  });

  test("tablePageFromResponse merges planning into each row", () => {
    const page = tablePageFromResponse({ data: [{ ...core, dueDate: "2026-12-01", estimate: 3 }], meta: { nextCursor: "abc" } });
    expect(page?.nextCursor).toBe("abc");
    expect(page?.items[0]).toMatchObject({ id: 1, dueDate: "2026-12-01", estimate: 3, updatedAt: null });
  });
});

describe("compactRelativeTime", () => {
  const now = Date.parse("2026-12-13T12:00:00.000Z");
  test("buckets", () => {
    expect(compactRelativeTime("2026-12-13T11:59:30.000Z", now)).toBe("just now");
    expect(compactRelativeTime("2026-12-13T11:55:00.000Z", now)).toBe("5m ago");
    expect(compactRelativeTime("2026-12-13T09:00:00.000Z", now)).toBe("3h ago");
    expect(compactRelativeTime("2026-12-10T12:00:00.000Z", now)).toBe("3d ago");
    expect(compactRelativeTime("2026-11-01T12:00:00.000Z", now)).toBe("Nov 1");
    expect(compactRelativeTime("2025-11-01T12:00:00.000Z", now)).toBe("Nov 1, 2025");
    expect(compactRelativeTime("garbage", now)).toBe("");
  });
});

describe("CSV export", () => {
  test("RFC 4180 quoting", () => {
    expect(csvCell("plain")).toBe("plain");
    expect(csvCell("a,b")).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell("line\nbreak")).toBe('"line\nbreak"');
    expect(csvCell(null)).toBe("");
    expect(csvCell(42)).toBe("42");
  });

  test("neutralises formula injection", () => {
    expect(csvCell("=SUM(A1)")).toBe("'=SUM(A1)");
    expect(csvCell("+1")).toBe("'+1");
    expect(csvCell("-2")).toBe("'-2");
    expect(csvCell("@cmd")).toBe("'@cmd");
    expect(csvCell("\tx")).toBe("'\tx");
    expect(csvCell('=HYPERLINK("x","y")')).toBe(`"'=HYPERLINK(""x"",""y"")"`);
    expect(csvCell("a=b")).toBe("a=b");
  });

  test("buildCsv writes a header and one CRLF record per item", () => {
    const item: TableItem = {
      id: 7, title: "=cmd, \"quoted\"", status: "doing", type: "user_story", backlogPosition: 0, priority: 0,
      assignee: { id: 2, name: "ada", kind: "human" }, labels: [{ id: 1, name: "ui" }, { id: 2, name: "web" }],
      dueDate: "2026-12-20", estimate: 3, createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-02T00:00:00.000Z", closedAt: null,
    };
    const csv = buildCsv([item, { ...item, id: 8, title: "plain", assignee: null, labels: [], dueDate: null, estimate: null }]);
    const lines = csv.split("\r\n");
    expect(lines[0]).toBe(CSV_COLUMNS.join(","));
    expect(lines[1]).toBe(`7,"'=cmd, ""quoted""",user_story,doing,P0,ada,ui; web,2026-12-20,3,2026-01-01T00:00:00.000Z,2026-01-02T00:00:00.000Z,`);
    expect(lines[2]).toBe("8,plain,user_story,doing,P0,,,,,2026-01-01T00:00:00.000Z,2026-01-02T00:00:00.000Z,");
    expect(lines[3]).toBe("");
    expect(csv.endsWith("\r\n")).toBe(true);
  });

  test("filename uses the local date", () => {
    expect(csvFilename("2026-12-13")).toBe("workboard-2026-12-13.csv");
  });
});
