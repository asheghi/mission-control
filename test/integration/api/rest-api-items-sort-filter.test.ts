// Sorting, multi-value facets, and date-range filters on GET /api/items,
// including keyset pagination under every sort order.
import { describe, expect, test } from "bun:test";
import { authHeader } from "../../helpers/api/authHeader";
import { probe } from "../../helpers/api/probe";
import { withApi } from "../../helpers/api/withApi";

interface Row { id: number; title: string; priority: number; dueDate: string | null; estimate: number | null; status: string }

async function create(url: string, token: string, body: Record<string, unknown>): Promise<number> {
  const created = await probe(fetch(`${url}/api/items`, {
    method: "POST",
    headers: { ...authHeader(token), "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }));
  expect(created.status).toBe(201);
  return created.body.data.item.id;
}

async function listAll(url: string, token: string, query: string, limit = 2): Promise<Row[]> {
  const rows: Row[] = [];
  let cursor: string | null = null;
  do {
    const suffix: string = cursor === null ? "" : `&cursor=${encodeURIComponent(cursor)}`;
    const page = await probe(fetch(`${url}/api/items?${query}&limit=${limit}${suffix}`, { headers: authHeader(token) }));
    expect(page.status).toBe(200);
    rows.push(...(page.body.data as unknown as Row[]));
    const next: unknown = page.body.meta.nextCursor;
    cursor = typeof next === "string" ? next : null;
  } while (cursor !== null);
  return rows;
}

describe("REST API: item list sorting and filters", () => {
  test("every sort pages through all items exactly once, nulls last", async () => {
    await withApi(async ({ url, aliceToken }) => {
      await create(url, aliceToken, { title: "banana", priority: 2, dueDate: "2026-12-20", estimate: 5 });
      await create(url, aliceToken, { title: "Apple", priority: 0 });
      await create(url, aliceToken, { title: "cherry", priority: 2, dueDate: "2026-12-01", estimate: 1 });
      await create(url, aliceToken, { title: "date", priority: 3, dueDate: "2026-12-20" });

      const titles = async (sort: string) => (await listAll(url, aliceToken, `sort=${sort}`)).map((row) => row.title);
      expect(await titles("title")).toEqual(["Apple", "banana", "cherry", "date"]);
      expect(await titles("-title")).toEqual(["date", "cherry", "banana", "Apple"]);
      expect(await titles("due")).toEqual(["cherry", "banana", "date", "Apple"]);
      expect(await titles("-due")).toEqual(["date", "banana", "cherry", "Apple"]);
      expect(await titles("estimate")).toEqual(["cherry", "banana", "Apple", "date"]);
      expect(await titles("-estimate")).toEqual(["banana", "cherry", "date", "Apple"]);
      expect(await titles("priority")).toEqual(["Apple", "banana", "cherry", "date"]);
      expect(await titles("id")).toEqual(["banana", "Apple", "cherry", "date"]);
      expect(await titles("-id")).toEqual(["date", "cherry", "Apple", "banana"]);
      for (const sort of ["created", "-created", "updated", "-updated", "status", "-status", "type", "assignee", "-estimate", "-priority"]) {
        const rows = await listAll(url, aliceToken, `sort=${sort}`, 1);
        expect(new Set(rows.map((row) => row.id)).size).toBe(4);
      }
    });
  });

  test("multi-value facets, due ranges, and the no-due-date filter", async () => {
    await withApi(async ({ url, aliceToken }) => {
      const a = await create(url, aliceToken, { title: "a", priority: 0, dueDate: "2026-12-10" });
      const b = await create(url, aliceToken, { title: "b", priority: 1, dueDate: "2026-12-15" });
      const c = await create(url, aliceToken, { title: "c", priority: 3 });
      const ids = async (query: string) => (await listAll(url, aliceToken, `${query}&sort=id`, 50)).map((row) => row.id);

      expect(await ids("priority=0,1")).toEqual([a, b]);
      expect(await ids("priority=3")).toEqual([c]);
      expect(await ids("status=todo,doing")).toEqual([a, b, c]);
      expect(await ids("dueFrom=2026-12-11")).toEqual([b]);
      expect(await ids("dueTo=2026-12-10")).toEqual([a]);
      expect(await ids("dueFrom=2026-12-10&dueTo=2026-12-15")).toEqual([a, b]);
      expect(await ids("hasDueDate=false")).toEqual([c]);
      expect(await ids("hasDueDate=true")).toEqual([a, b]);
      expect(await ids(`q=%23${b}`)).toEqual([b]);
      expect(await ids("createdAfter=2000-01-01T00:00:00Z")).toEqual([a, b, c]);
      expect(await ids("createdBefore=2000-01-01T00:00:00Z")).toEqual([]);
      expect(await ids("updatedAfter=2999-01-01T00:00:00%2B01:00")).toEqual([]);
    });
  });

  test("invalid sorts, dates, and mismatched cursors are 400s", async () => {
    await withApi(async ({ url, aliceToken }) => {
      for (let index = 0; index < 3; index += 1) await create(url, aliceToken, { title: `t${index}` });
      for (const query of ["sort=color", "sort=--due", "priority=7", "dueFrom=2026-02-30", "createdAfter=yesterday", "hasDueDate=maybe"]) {
        const response = await probe(fetch(`${url}/api/items?${query}`, { headers: authHeader(aliceToken) }));
        expect(response.status).toBe(400);
      }
      const first = await probe(fetch(`${url}/api/items?sort=title&limit=1`, { headers: authHeader(aliceToken) }));
      const cursor = encodeURIComponent(first.body.meta.nextCursor);
      const mismatched = await probe(fetch(`${url}/api/items?sort=due&limit=1&cursor=${cursor}`, { headers: authHeader(aliceToken) }));
      expect(mismatched.status).toBe(400);
      const legacy = await probe(fetch(`${url}/api/items?limit=1`, { headers: authHeader(aliceToken) }));
      const next = await probe(fetch(`${url}/api/items?limit=1&cursor=${encodeURIComponent(legacy.body.meta.nextCursor)}`, { headers: authHeader(aliceToken) }));
      expect(next.status).toBe(200);
    });
  });
});
