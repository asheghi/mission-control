import type { Priority, WorkStatus } from "../../../domain/types";
import { listPageFromResponse, planningFromValue } from "../list/data";
import type { ListItem, TableItem } from "../list/types";

export interface MineItem {
  readonly item: ListItem;
  readonly assigned: boolean;
  readonly mentioned: boolean;
}

export interface MinePage {
  readonly items: readonly MineItem[];
  readonly nextCursor: string | null;
}

export function minePageFromResponse(value: unknown): MinePage | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const response = value as { data?: unknown; meta?: unknown };
  if (!Array.isArray(response.data) || response.meta === null || typeof response.meta !== "object") return null;
  const wrappers = response.data as unknown[];
  const parsed = listPageFromResponse({
    data: wrappers.map((entry) => entry !== null && typeof entry === "object" ? (entry as { item?: unknown }).item : null),
    meta: response.meta,
  });
  if (parsed === null) return null;
  const items: MineItem[] = [];
  for (let index = 0; index < wrappers.length; index += 1) {
    const wrapper = wrappers[index];
    if (wrapper === null || typeof wrapper !== "object") return null;
    const row = wrapper as { item?: ListItem; assigned?: unknown; mentioned?: unknown };
    if (typeof row.assigned !== "boolean" || typeof row.mentioned !== "boolean" || (!row.assigned && !row.mentioned)) return null;
    const item = parsed.items[index];
    if (item === undefined) return null;
    items.push({ item, assigned: row.assigned, mentioned: row.mentioned });
  }
  return { items, nextCursor: parsed.nextCursor };
}

export function statusLabel(status: WorkStatus): string {
  return ({ todo: "To do", doing: "Doing", blocked: "Blocked", done: "Done" })[status];
}

export function priorityLabel(priority: Priority): string {
  return `P${priority}`;
}

// --- the redesigned inbox ----------------------------------------------------

export type MineTab = "open" | "done" | "all";

export interface MineRow {
  readonly item: TableItem;
  readonly assigned: boolean;
  readonly mentioned: boolean;
}

export interface MineRowsPage {
  readonly rows: readonly MineRow[];
  readonly nextCursor: string | null;
}

/** `minePageFromResponse` plus each item's due date, estimate, and timestamps. */
export function mineRowsFromResponse(value: unknown): MineRowsPage | null {
  const page = minePageFromResponse(value);
  if (page === null) return null;
  const wrappers = (value as { data: unknown[] }).data;
  const rows: MineRow[] = [];
  for (let index = 0; index < page.items.length; index += 1) {
    const entry = page.items[index];
    const wrapper = wrappers[index] as { item?: unknown } | undefined;
    const planning = planningFromValue(wrapper?.item);
    if (entry === undefined || planning === null) return null;
    rows.push({ item: { ...entry.item, ...planning }, assigned: entry.assigned, mentioned: entry.mentioned });
  }
  return { rows, nextCursor: page.nextCursor };
}

/**
 * The tab a `#/mine?status=…` hash names. `done` and `all` are tabs of their
 * own; anything else — no query, `open`, or a legacy single status such as
 * `todo` — is the default Open tab.
 */
export function mineTabFromHash(hash: string): MineTab {
  const separator = hash.indexOf("?");
  if (separator === -1) return "open";
  const status = new URLSearchParams(hash.slice(separator + 1)).get("status");
  return status === "done" || status === "all" ? status : "open";
}

export function mineHashForTab(tab: MineTab): string {
  return tab === "open" ? "#/mine" : `#/mine?status=${tab}`;
}

/**
 * Inbox order inside one group: overdue work first, then by priority (P0
 * first), then the nearest due date, then the most recently touched.
 */
export function compareMineRows(a: MineRow, b: MineRow, today: string): number {
  const overdue = (row: MineRow): number => row.item.status !== "done" && row.item.dueDate !== null && row.item.dueDate < today ? 0 : 1;
  const byOverdue = overdue(a) - overdue(b);
  if (byOverdue !== 0) return byOverdue;
  if (a.item.status === "done" && b.item.status === "done") {
    return (b.item.closedAt ?? b.item.updatedAt ?? "").localeCompare(a.item.closedAt ?? a.item.updatedAt ?? "");
  }
  const byPriority = a.item.priority - b.item.priority;
  if (byPriority !== 0) return byPriority;
  const dueA = a.item.dueDate ?? "9999-99-99";
  const dueB = b.item.dueDate ?? "9999-99-99";
  if (dueA !== dueB) return dueA < dueB ? -1 : 1;
  const byUpdated = (b.item.updatedAt ?? "").localeCompare(a.item.updatedAt ?? "");
  return byUpdated !== 0 ? byUpdated : b.item.id - a.item.id;
}

export interface MineGroup {
  readonly status: WorkStatus;
  readonly rows: readonly MineRow[];
}

const GROUP_ORDER: Readonly<Record<MineTab, readonly WorkStatus[]>> = {
  open: ["doing", "blocked", "todo"],
  done: ["done"],
  all: ["doing", "blocked", "todo", "done"],
};

/** Rows of one tab, grouped by status in inbox order; empty groups are dropped. */
export function groupMineRows(rows: readonly MineRow[], tab: MineTab, today: string): MineGroup[] {
  return GROUP_ORDER[tab]
    .map((status) => ({
      status,
      rows: rows.filter((row) => row.item.status === status).sort((a, b) => compareMineRows(a, b, today)),
    }))
    .filter((group) => group.rows.length > 0);
}

export function mineTabCounts(rows: readonly MineRow[]): Readonly<Record<MineTab, number>> {
  const done = rows.filter((row) => row.item.status === "done").length;
  return { open: rows.length - done, done, all: rows.length };
}
