// Pure presentation logic for the item activity feed: how one history entry
// reads as a sentence, how comments and history interleave, who may edit a
// comment, and how far the sub-items have progressed. No DOM, no I/O, so every
// rule here is unit-tested directly (test/unit/web/detail-activity.test.ts).
import { ITEM_RELATIONSHIP_LABELS, WORK_ITEM_TYPE_LABELS } from "../../../domain/types";
import type { DetailComment, DetailHistoryEntry, DetailItem } from "./types";

/** Mirrors the design system's STATUS_LABELS (src/web/ui/work.tsx). */
const STATUS_TEXT: Readonly<Record<string, string>> = {
  todo: "To do",
  doing: "In progress",
  blocked: "Blocked",
  done: "Done",
};

/** Mirrors the design system's PRIORITY_LABELS. */
const PRIORITY_TEXT: Readonly<Record<string, string>> = { 0: "Urgent", 1: "High", 2: "Medium", 3: "Low" };

/** The glyph family a history line is drawn with. */
export type HistoryKind =
  | "created"
  | "title"
  | "body"
  | "status"
  | "priority"
  | "type"
  | "assignee"
  | "label"
  | "parent"
  | "link"
  | "due"
  | "estimate"
  | "order"
  | "other";

/**
 * One history entry as a sentence: `<actor> <verb> [from → to]`.
 *
 * `from`/`to` are display values (already labelled), shown as quiet chips so
 * the reader can scan the change; either may be null when the sentence alone
 * carries the meaning ("cleared the due date").
 */
export interface HistoryDescription {
  readonly kind: HistoryKind;
  readonly verb: string;
  readonly from: string | null;
  readonly to: string | null;
  /**
   * Bookkeeping a person does not need in the activity feed (backlog
   * reordering). It stays in the full History tab, which is the audit trail.
   */
  readonly quiet: boolean;
}

function lookup(map: Readonly<Record<string, string>>, value: string | null): string | null {
  if (value === null) return null;
  return map[value] ?? value;
}

const DAY_FORMAT = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/**
 * A YYYY-MM-DD calendar day for a history line. Read as a UTC midnight and
 * formatted in UTC, so the printed day never shifts with the reader's zone;
 * relative words ("Tomorrow") are wrong for past events and are not used.
 */
export function formatCalendarDay(date: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (match === null) return date;
  const value = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return Number.isNaN(value.getTime()) ? date : DAY_FORMAT.format(value);
}

function points(value: string): string {
  return `${value} ${value === "1" ? "point" : "points"}`;
}

function relationshipText(raw: string | null): { name: string; itemId: number } | null {
  if (raw === null) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed === null || typeof parsed !== "object") return null;
    const { name, itemId } = parsed as { name?: unknown; itemId?: unknown };
    if (typeof name !== "string" || typeof itemId !== "number" || !Number.isSafeInteger(itemId)) return null;
    return { name, itemId };
  } catch {
    return null;
  }
}

function relationshipVerb(added: boolean, name: string, itemId: number): string {
  const target = `#${itemId}`;
  if (name === "duplicate_of") return added ? `marked this a duplicate of ${target}` : `unmarked this as a duplicate of ${target}`;
  if (name === "duplicate") return added ? `marked ${target} as a duplicate` : `unmarked ${target} as a duplicate`;
  if (name === "related") return added ? `linked related item ${target}` : `unlinked related item ${target}`;
  const label = (ITEM_RELATIONSHIP_LABELS[name as keyof typeof ITEM_RELATIONSHIP_LABELS] ?? name).toLowerCase();
  return added ? `added ${label} ${target}` : `removed ${label} ${target}`;
}

const UNASSIGNED = "(unassigned)";
const NO_PARENT = "(none)";

/** Describe one history entry. Unknown fields fall back to "changed <field>". */
export function describeHistory(entry: Pick<DetailHistoryEntry, "field" | "oldValue" | "newValue">): HistoryDescription {
  const { field, oldValue, newValue } = entry;
  const plain = (kind: HistoryKind, verb: string, from: string | null = null, to: string | null = null, quiet = false): HistoryDescription =>
    ({ kind, verb, from, to, quiet });
  switch (field) {
    case "created":
      return plain("created", "created the item");
    case "title":
      return plain("title", "changed the title", oldValue, newValue);
    case "body":
      return plain("body", oldValue === null || oldValue === "" ? "added a description" : newValue === null || newValue === "" ? "removed the description" : "updated the description");
    case "status":
      return plain("status", "changed status", lookup(STATUS_TEXT, oldValue), lookup(STATUS_TEXT, newValue));
    case "priority":
      return plain("priority", "changed priority", lookup(PRIORITY_TEXT, oldValue), lookup(PRIORITY_TEXT, newValue));
    case "type":
      return plain("type", "changed type", lookup(WORK_ITEM_TYPE_LABELS, oldValue), lookup(WORK_ITEM_TYPE_LABELS, newValue));
    case "assignee": {
      const before = oldValue === null || oldValue === UNASSIGNED ? null : oldValue;
      const after = newValue === null || newValue === UNASSIGNED ? null : newValue;
      if (before === null && after !== null) return plain("assignee", `assigned ${after}`);
      if (before !== null && after === null) return plain("assignee", `unassigned ${before}`);
      return plain("assignee", "reassigned", before, after);
    }
    case "parent": {
      const before = oldValue === null || oldValue === NO_PARENT ? null : oldValue;
      const after = newValue === null || newValue === NO_PARENT ? null : newValue;
      if (before === null && after !== null) return plain("parent", "set the parent to", null, after);
      if (before !== null && after === null) return plain("parent", "removed the parent", before, null);
      return plain("parent", "moved to a new parent", before, after);
    }
    case "dueDate":
      if (newValue === null) return plain("due", "cleared the due date", oldValue === null ? null : formatCalendarDay(oldValue));
      if (oldValue === null) return plain("due", "set the due date to", null, formatCalendarDay(newValue));
      return plain("due", "changed the due date", formatCalendarDay(oldValue), formatCalendarDay(newValue));
    case "estimate":
      if (newValue === null) return plain("estimate", "cleared the estimate", oldValue === null ? null : points(oldValue));
      if (oldValue === null) return plain("estimate", "estimated", null, points(newValue));
      return plain("estimate", "changed the estimate", points(oldValue), points(newValue));
    case "label.added":
      return plain("label", "added label", null, newValue);
    case "label.removed":
      return plain("label", "removed label", oldValue, null);
    case "relationship.added":
    case "relationship.removed": {
      const added = field === "relationship.added";
      const link = relationshipText(added ? newValue : oldValue);
      return link === null
        ? plain("link", added ? "added a link" : "removed a link")
        : plain("link", relationshipVerb(added, link.name, link.itemId));
    }
    case "backlogPosition":
      return plain("order", "reordered it in the backlog", null, null, true);
    default:
      return plain("other", `changed ${field}`, oldValue, newValue);
  }
}

/** The sentence as plain text, for titles and screen readers. */
export function historySentence(actorName: string, description: HistoryDescription): string {
  const values = description.from !== null && description.to !== null
    ? ` from ${description.from} to ${description.to}`
    : description.to !== null ? ` ${description.to}` : description.from !== null ? ` ${description.from}` : "";
  return `${actorName} ${description.verb}${values}`;
}

/** One row of the merged activity feed. */
export type ActivityEntry =
  | { readonly kind: "comment"; readonly key: string; readonly at: number; readonly comment: DetailComment }
  | { readonly kind: "event"; readonly key: string; readonly at: number; readonly entry: DetailHistoryEntry; readonly description: HistoryDescription };

function instant(iso: string): number {
  const value = Date.parse(iso);
  return Number.isFinite(value) ? value : 0;
}

/**
 * Interleave comments and history, newest first.
 *
 * `visibleComments` is the slice of comments currently disclosed. While older
 * comments are still hidden, history older than the oldest visible comment is
 * hidden too, so "Show older" reveals one coherent stretch of time rather than
 * leaving a wall of stale events under a short thread. Quiet entries and the
 * history of the comment thread itself never appear.
 */
export function buildActivity(
  visibleComments: readonly DetailComment[],
  history: readonly DetailHistoryEntry[],
  olderHidden: boolean,
): readonly ActivityEntry[] {
  const oldestVisible = visibleComments.reduce((oldest, comment) => Math.min(oldest, instant(comment.createdAt)), Number.POSITIVE_INFINITY);
  const entries: ActivityEntry[] = visibleComments.map((comment) => ({
    kind: "comment", key: `c${comment.id}`, at: instant(comment.createdAt), comment,
  }));
  for (const entry of history) {
    const description = describeHistory(entry);
    if (description.quiet) continue;
    const at = instant(entry.createdAt);
    if (olderHidden && at < oldestVisible) continue;
    entries.push({ kind: "event", key: `h${entry.id}`, at, entry, description });
  }
  return entries.sort((left, right) => {
    if (left.at !== right.at) return right.at - left.at;
    // Same instant: a comment reads after the change it explains, so the
    // event sits below it in a newest-first feed; then newest id first.
    if (left.kind !== right.kind) return left.kind === "comment" ? -1 : 1;
    const leftId = left.kind === "comment" ? left.comment.id : left.entry.id;
    const rightId = right.kind === "comment" ? right.comment.id : right.entry.id;
    return rightId - leftId;
  });
}

/**
 * Whether the signed-in participant may edit or delete a comment. The server
 * enforces author-only (403 otherwise); the view mirrors it so the actions are
 * never offered on someone else's comment.
 */
export function canEditComment(comment: Pick<DetailComment, "author">, meId: number | null | undefined): boolean {
  return meId !== null && meId !== undefined && comment.author.id === meId;
}

export interface ChildProgress {
  readonly done: number;
  readonly total: number;
  /** 0-100, rounded down so "almost done" never reads as 100%. */
  readonly percent: number;
}

export function childProgress(children: readonly Pick<DetailItem, "status">[]): ChildProgress {
  const total = children.length;
  const done = children.filter((child) => child.status === "done").length;
  return { done, total, percent: total === 0 ? 0 : Math.floor((done / total) * 100) };
}

/** Breadcrumb-ready ancestor chain from the furthest ancestor to the parent. */
export function ancestorChain<T extends { readonly id: number; readonly parentId: number | null }>(
  parent: T | null,
  lookupItem: (id: number) => T | undefined,
  limit = 6,
): readonly T[] {
  const chain: T[] = [];
  const seen = new Set<number>();
  let current: T | undefined = parent ?? undefined;
  while (current !== undefined && !seen.has(current.id) && chain.length < limit) {
    chain.unshift(current);
    seen.add(current.id);
    current = current.parentId === null ? undefined : lookupItem(current.parentId);
  }
  return chain;
}
