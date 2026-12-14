import { useEffect, useState } from "preact/hooks";
import { listItems } from "../../../api/listItems";

/**
 * Done children per parent. The backlog read is open work only, so progress
 * ("2 of 5 done") needs the finished items too; they are read separately and
 * best-effort — a failure only hides the ring, it never blocks the backlog.
 */
const DONE_PAGE_LIMIT = 100;
const DONE_MAX_PAGES = 10;

export function useDoneChildCounts(refreshGeneration: number): ReadonlyMap<number, number> | null {
  const [counts, setCounts] = useState<ReadonlyMap<number, number> | null>(null);
  useEffect(() => {
    const state = { cancelled: false };
    void (async () => {
      const next = new Map<number, number>();
      let cursor: string | null = null;
      try {
        for (let page = 0; page < DONE_MAX_PAGES; page += 1) {
          const response = await listItems({ status: "done", limit: DONE_PAGE_LIMIT, ...(cursor !== null ? { cursor } : {}) }) as {
            data?: unknown;
            meta?: { nextCursor?: unknown };
          };
          if (!Array.isArray(response.data)) return;
          for (const entry of response.data as Array<{ parentId?: unknown }>) {
            if (typeof entry.parentId === "number") next.set(entry.parentId, (next.get(entry.parentId) ?? 0) + 1);
          }
          const nextCursor = response.meta?.nextCursor;
          if (typeof nextCursor !== "string" || nextCursor === "") break;
          cursor = nextCursor;
        }
        if (!state.cancelled) setCounts(next);
      } catch {
        // Progress is decoration on top of the backlog; the backlog's own read
        // reports authentication and network failures.
      }
    })();
    return () => { state.cancelled = true; };
  }, [refreshGeneration]);
  return counts;
}
