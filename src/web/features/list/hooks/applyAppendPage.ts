import type { TablePage } from "../types";
import { LIST_ERRORS } from "./LIST_ERRORS";
import type { ListCore } from "./types";

/** Append the next page, stopping pagination if the cursor stops advancing. */
export function applyAppendPage(core: ListCore, page: TablePage, queryKey: string, requestedCursor: string | null): void {
  const history = core.cursorHistoryRef.current.get(queryKey) ?? new Set<string>();
  const appended = page.items.filter((item) => !core.seenIdsRef.current.has(item.id));
  const cursorRepeated = page.nextCursor !== null
    && (page.nextCursor === requestedCursor || history.has(page.nextCursor));
  const noProgress = page.nextCursor !== null && appended.length === 0;
  if (cursorRepeated || noProgress) {
    core.terminatePagination(LIST_ERRORS.pagination);
    return;
  }
  const nextSeenIds = new Set(core.seenIdsRef.current);
  for (const item of appended) nextSeenIds.add(item.id);
  core.seenIdsRef.current = nextSeenIds;
  core.publishItems([...core.itemsRef.current, ...appended]);
  if (page.nextCursor !== null) history.add(page.nextCursor);
  core.cursorHistoryRef.current.set(queryKey, history);
  core.nextCursorRef.current = page.nextCursor;
  core.setNextCursor(page.nextCursor);
  core.setError("");
}
