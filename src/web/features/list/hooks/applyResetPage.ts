import type { TablePage } from "../types";
import type { ListCore } from "./types";

/** Replace the list with a freshly loaded first page. */
export function applyResetPage(core: ListCore, page: TablePage, queryKey: string, preserveSelection: boolean): void {
  const nextSeenIds = new Set(page.items.map((item) => item.id));
  const nextHistory = new Set<string>();
  if (page.nextCursor !== null) nextHistory.add(page.nextCursor);
  core.cursorHistoryRef.current.set(queryKey, nextHistory);
  core.seenIdsRef.current = nextSeenIds;
  core.publishItems(page.items);
  core.nextCursorRef.current = page.nextCursor;
  core.setNextCursor(page.nextCursor);
  core.paginationTerminatedRef.current = false;
  core.setPaginationTerminated(false);
  if (!preserveSelection) core.publishSelection(new Set());
  else {
    // Keep the rows that are still on screen selected, so a bulk
    // change can be followed by another without reselecting.
    const kept = new Set([...core.selectedRef.current].filter((id) => nextSeenIds.has(id)));
    if (kept.size !== core.selectedRef.current.size) core.publishSelection(kept);
  }
  core.loadedRef.current = true;
  core.setError("");
}
