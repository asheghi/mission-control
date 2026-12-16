import { listBacklog } from "../../../api/listBacklog";
import { listItems } from "../../../api/listItems";
import { isRecord } from "../../../lib/isRecord";
import type { BoardItem } from "../types";
import { boardItemsFromResponse } from "./boardItemsFromResponse";

/** The server's page cap for `GET /api/items`. */
const MAX_PAGE = 100;

export interface BoardItemsResult {
  readonly items: readonly BoardItem[];
  /** True when older done items exist beyond the ones loaded. */
  readonly moreDone: boolean;
}

/** Parents before their children, siblings in backlog order: the order the Backlog view shows. */
function backlogTreeOrder(records: readonly Record<string, unknown>[]): Record<string, unknown>[] {
  const ids = new Set(records.map((record) => record.id));
  const children = new Map<unknown, Record<string, unknown>[]>();
  for (const record of records) {
    // An unfinished child of a done parent is not in the backlog payload's parent set: treat it as a root.
    const parent = ids.has(record.parentId) ? record.parentId : null;
    const siblings = children.get(parent) ?? [];
    siblings.push(record);
    children.set(parent, siblings);
  }
  const ordered: Record<string, unknown>[] = [];
  const visit = (parent: unknown): void => {
    for (const record of children.get(parent) ?? []) {
      ordered.push(record);
      visit(record.id);
    }
  };
  visit(null);
  return ordered;
}

async function fetchRecentDone(doneWanted: number): Promise<{ records: unknown[]; more: boolean } | null> {
  const records: unknown[] = [];
  let cursor: string | null = null;
  do {
    const response = await listItems({ status: "done", limit: Math.min(MAX_PAGE, doneWanted - records.length), cursor });
    if (!isRecord(response) || !Array.isArray(response.data)) return null;
    records.push(...(response.data as unknown[]));
    const meta = isRecord(response.meta) ? response.meta : null;
    cursor = typeof meta?.nextCursor === "string" ? meta.nextCursor : null;
  } while (cursor !== null && records.length < doneWanted);
  return { records, more: cursor !== null };
}

/**
 * Every unfinished item (the backlog endpoint is deliberately uncapped) plus
 * the `doneWanted` most recently updated done items. A real board's done
 * column outgrows the rest of it by an order of magnitude, so it is paged
 * instead of loaded whole. Returns null when a payload is malformed.
 */
export async function fetchBoardItems(doneWanted: number): Promise<BoardItemsResult | null> {
  const [backlog, done] = await Promise.all([listBacklog(), fetchRecentDone(doneWanted)]);
  if (done === null || !isRecord(backlog) || !Array.isArray(backlog.data)) return null;
  const open = (backlog.data as unknown[]).filter(isRecord);
  if (open.length !== backlog.data.length) return null;

  const openItems = boardItemsFromResponse({ data: backlogTreeOrder(open) });
  const doneItems = boardItemsFromResponse({ data: done.records });
  if (openItems === null || doneItems === null) return null;
  return { items: [...openItems, ...doneItems], moreDone: done.more };
}
