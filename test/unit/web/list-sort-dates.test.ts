// The All-work view's date facets, sort cycling, and their wire queries.
import { describe, expect, test } from "bun:test";
import { nextSort } from "../../../src/web/features/list/columns/nextSort";
import { dateFacetLabel } from "../../../src/web/features/list/filters/dates/dateFacetLabel";
import { dateFacetQuery } from "../../../src/web/features/list/filters/dates/dateFacetQuery";
import { parseDateFacet } from "../../../src/web/features/list/filters/dates/parseDateFacet";
import { emptyListFilters } from "../../../src/web/features/list/filters/emptyListFilters";
import { listFiltersToQuery } from "../../../src/web/features/list/filters/listFiltersToQuery";

const TODAY = "2026-12-16";

function localMidnight(date: string): string {
  const [year = 0, month = 1, day = 1] = date.split("-").map(Number);
  return new Date(year, month - 1, day).toISOString();
}

describe("date facets", () => {
  test("parse presets and ranges, rejecting the rest", () => {
    expect(parseDateFacet("due", "overdue")).toEqual({ kind: "preset", preset: "overdue" });
    expect(parseDateFacet("created", "overdue")).toBeNull();
    expect(parseDateFacet("created", "30d")).toEqual({ kind: "preset", preset: "30d" });
    expect(parseDateFacet("due", "2026-12-01..")).toEqual({ kind: "range", from: "2026-12-01", to: "" });
    expect(parseDateFacet("due", "..")).toBeNull();
    expect(parseDateFacet("due", "2026-12-09..2026-12-01")).toBeNull();
    expect(parseDateFacet("due", "")).toBeNull();
  });

  test("due presets resolve against today; ranges are inclusive dates", () => {
    expect(dateFacetQuery("due", "overdue", TODAY)).toEqual({ dueBefore: TODAY });
    expect(dateFacetQuery("due", "today", TODAY)).toEqual({ dueFrom: TODAY, dueTo: TODAY });
    expect(dateFacetQuery("due", "next7", TODAY)).toEqual({ dueFrom: TODAY, dueTo: "2026-12-22" });
    expect(dateFacetQuery("due", "none", TODAY)).toEqual({ hasDueDate: "false" });
    expect(dateFacetQuery("due", "any", TODAY)).toEqual({ hasDueDate: "true" });
    expect(dateFacetQuery("due", "..2027-01-31", TODAY)).toEqual({ dueTo: "2027-01-31" });
  });

  test("created/updated cover whole local days as half-open instants", () => {
    expect(dateFacetQuery("created", "today", TODAY)).toEqual({ createdAfter: localMidnight(TODAY) });
    expect(dateFacetQuery("updated", "7d", TODAY)).toEqual({ updatedAfter: localMidnight("2026-12-10") });
    expect(dateFacetQuery("created", "2026-12-01..2026-12-31", TODAY)).toEqual({
      createdAfter: localMidnight("2026-12-01"),
      createdBefore: localMidnight("2027-01-01"),
    });
  });

  test("labels", () => {
    expect(dateFacetLabel("due", "next30")).toBe("Due in the next 30 days");
    expect(dateFacetLabel("updated", "90d")).toBe("Last 90 days");
    expect(dateFacetLabel("due", "")).toBe("");
    expect(dateFacetLabel("due", "2020-03-04..")).toBe("From Mar 4, 2020");
  });

  test("a full filter set maps to one query", () => {
    expect(listFiltersToQuery({ ...emptyListFilters(), status: "todo,doing", priority: "0", sort: "-due", due: "none", created: "today" }, TODAY))
      .toEqual({ status: "todo,doing", priority: "0", sort: "-due", hasDueDate: "false", createdAfter: localMidnight(TODAY) });
  });
});

describe("nextSort", () => {
  test("cycles first direction, the other direction, then the default", () => {
    expect(nextSort("", "title", false)).toBe("title");
    expect(nextSort("title", "title", false)).toBe("-title");
    expect(nextSort("-title", "title", false)).toBe("");
    expect(nextSort("-due", "title", false)).toBe("title");
  });

  test("the default (-updated) is the first state of the Updated column", () => {
    expect(nextSort("", "updated", true)).toBe("updated");
    expect(nextSort("updated", "updated", true)).toBe("");
    expect(nextSort("", "created", true)).toBe("-created");
  });
});
