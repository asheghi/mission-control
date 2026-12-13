// Pure logic behind the Insights dashboard: response validation, chart
// scaling, percentage maths, and the activity-feed sentences. No DOM, no
// fetch, no clock — every function here is deterministic so it can be unit
// tested directly (test/unit/web/insights-data.test.ts).
import type { Priority, WorkItemType, WorkStatus } from "../../../domain/types";
import type { LabelSummary, Participant, WorkItem } from "../../lib/types";

// ------------------------------------------------------------ Wire shapes

export interface InsightsAssignee {
  readonly id: number;
  readonly name: string;
  readonly kind: "human" | "agent";
}

export interface ActivityEntry {
  readonly id: number;
  readonly itemId: number;
  readonly actorId: number;
  readonly actorName: string;
  readonly field: string;
  readonly oldValue: string | null;
  readonly newValue: string | null;
  readonly createdAt: string;
  readonly itemTitle: string;
}

/** Mirrors `InsightsDto` in src/app/workboard.ts. */
export interface Insights {
  readonly today: string;
  readonly totals: {
    readonly total: number;
    readonly open: number;
    readonly todo: number;
    readonly doing: number;
    readonly blocked: number;
    readonly done: number;
    readonly openPoints: number;
    readonly donePoints: number;
    readonly unassignedOpen: number;
    readonly overdue: number;
    readonly dueThisWeek: number;
  };
  readonly byType: readonly { readonly type: WorkItemType; readonly open: number; readonly done: number }[];
  readonly byPriority: readonly { readonly priority: Priority; readonly open: number }[];
  readonly byAssignee: readonly {
    readonly assignee: InsightsAssignee | null;
    readonly todo: number;
    readonly doing: number;
    readonly blocked: number;
    readonly points: number;
  }[];
  readonly byLabel: readonly { readonly label: LabelSummary; readonly open: number }[];
  readonly throughput: readonly { readonly weekStart: string; readonly created: number; readonly closed: number }[];
  readonly overdueItems: readonly WorkItem[];
  readonly dueSoonItems: readonly WorkItem[];
  readonly activity: readonly ActivityEntry[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Accept an `/api/insights` envelope (or its `data`) when it has the shape the
 * dashboard reads; null otherwise, so a malformed reply becomes an error state
 * instead of a crash mid-render.
 */
export function insightsFromResponse(response: unknown): Insights | null {
  const data = isRecord(response) && "data" in response ? response.data : response;
  if (!isRecord(data) || typeof data.today !== "string" || !isRecord(data.totals)) return null;
  const totals = data.totals;
  const numericTotals = ["total", "open", "todo", "doing", "blocked", "done", "openPoints", "donePoints", "unassignedOpen", "overdue", "dueThisWeek"];
  if (!numericTotals.every((key) => typeof totals[key] === "number" && Number.isFinite(totals[key]))) return null;
  const lists = ["byType", "byPriority", "byAssignee", "byLabel", "throughput", "overdueItems", "dueSoonItems", "activity"];
  if (!lists.every((key) => Array.isArray(data[key]))) return null;
  return data as unknown as Insights;
}

// ------------------------------------------------------------ Percentages

/** Whole-number percentage of `part` in `total`; 0 when there is no total. */
export function percent(part: number, total: number): number {
  if (!(total > 0) || !(part > 0)) return 0;
  return Math.min(100, Math.round((part / total) * 100));
}

/**
 * Whole-number shares of `values` that sum to exactly 100 (largest-remainder
 * rounding), so a legend never reads "33% + 33% + 33%". All zeros → all zeros.
 */
export function shares(values: readonly number[]): number[] {
  const clean = values.map((value) => (Number.isFinite(value) && value > 0 ? value : 0));
  const total = clean.reduce((sum, value) => sum + value, 0);
  if (total === 0) return clean.map(() => 0);
  const raw = clean.map((value) => (value / total) * 100);
  const floors = raw.map(Math.floor);
  let remainder = 100 - floors.reduce((sum, value) => sum + value, 0);
  const order = raw
    .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((a, b) => b.fraction - a.fraction || a.index - b.index);
  for (const { index } of order) {
    if (remainder <= 0) break;
    floors[index] = (floors[index] ?? 0) + 1;
    remainder -= 1;
  }
  return floors;
}

/** Width of a bar as a CSS percentage of `max`; a non-zero value never vanishes. */
export function barWidth(value: number, max: number, minVisible = 2): number {
  if (!(max > 0) || !(value > 0)) return 0;
  return Math.max(minVisible, Math.min(100, (value / max) * 100));
}

// ------------------------------------------------------------------ Ticks

/**
 * A "nice" y-axis for counts: a rounded top at or above `max` and evenly
 * spaced integer ticks from 0 (inclusive) to the top (inclusive).
 */
export function niceScale(max: number, targetTicks = 4): { readonly top: number; readonly ticks: readonly number[] } {
  const value = Number.isFinite(max) && max > 0 ? max : 0;
  if (value === 0) return { top: 4, ticks: [0, 1, 2, 3, 4] };
  const rough = value / Math.max(1, targetTicks);
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, [1, 2, 2.5, 5, 10].map((factor) => factor * magnitude).find((candidate) => candidate >= rough && Number.isInteger(candidate)) ?? Math.ceil(rough));
  const top = Math.ceil(value / step) * step;
  const ticks: number[] = [];
  for (let tick = 0; tick <= top; tick += step) ticks.push(tick);
  return { top, ticks };
}

// ------------------------------------------------------------------ Dates

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function parseDate(date: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (match === null) return null;
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

/** "2026-11-03" → "Nov 3"; with a different `currentYear` → "Nov 3, 2025". */
export function shortDate(date: string, currentYear?: number): string {
  const parsed = parseDate(date);
  if (parsed === null) return date;
  const base = `${MONTHS[parsed.month - 1] ?? "?"} ${parsed.day}`;
  return currentYear !== undefined && currentYear !== parsed.year ? `${base}, ${parsed.year}` : base;
}

/** "2026-12-13" → "Sun, Dec 13, 2026" (calendar date, no timezone shift). */
export function longDate(date: string): string {
  const parsed = parseDate(date);
  if (parsed === null) return date;
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day)).getUTCDay()];
  return `${weekday}, ${MONTHS[parsed.month - 1]} ${parsed.day}, ${parsed.year}`;
}

// ------------------------------------------------------------- Throughput

export interface ThroughputSummary {
  readonly created: number;
  readonly closed: number;
  /** Closed minus created over the window: positive means the backlog shrank. */
  readonly net: number;
  readonly scale: { readonly top: number; readonly ticks: readonly number[] };
}

export function summarizeThroughput(weeks: Insights["throughput"]): ThroughputSummary {
  const created = weeks.reduce((sum, week) => sum + week.created, 0);
  const closed = weeks.reduce((sum, week) => sum + week.closed, 0);
  const peak = weeks.reduce((max, week) => Math.max(max, week.created, week.closed), 0);
  return { created, closed, net: closed - created, scale: niceScale(peak) };
}

// --------------------------------------------------------------- Workload

export interface WorkloadRow {
  readonly key: string;
  readonly name: string;
  readonly kind: "human" | "agent" | null;
  readonly color: string | undefined;
  readonly href: string;
  readonly todo: number;
  readonly doing: number;
  readonly blocked: number;
  readonly open: number;
  readonly points: number;
}

/** Assignee rows, busiest first; the Unassigned row always last. */
export function workloadRows(rows: Insights["byAssignee"], participants: readonly Participant[]): WorkloadRow[] {
  const mapped = rows.map((row): WorkloadRow => {
    const open = row.todo + row.doing + row.blocked;
    if (row.assignee === null) {
      return { key: "unassigned", name: "Unassigned", kind: null, color: undefined, href: "#/list?assignee=unassigned", todo: row.todo, doing: row.doing, blocked: row.blocked, open, points: row.points };
    }
    const color = participants.find((participant) => participant.id === row.assignee?.id)?.avatarColor;
    return {
      key: `p${row.assignee.id}`,
      name: row.assignee.name,
      kind: row.assignee.kind,
      color,
      href: `#/list?assignee=${row.assignee.id}`,
      todo: row.todo,
      doing: row.doing,
      blocked: row.blocked,
      open,
      points: row.points,
    };
  });
  return mapped.sort((a, b) => {
    if ((a.kind === null) !== (b.kind === null)) return a.kind === null ? 1 : -1;
    return b.open - a.open || b.points - a.points || a.name.localeCompare(b.name);
  });
}

// --------------------------------------------------------------- Activity

const STATUS_NAMES: Readonly<Record<string, string>> = { todo: "To do", doing: "In progress", blocked: "Blocked", done: "Done" };
const PRIORITY_NAMES: Readonly<Record<string, string>> = { "0": "Urgent", "1": "High", "2": "Medium", "3": "Low" };
const TYPE_NAMES: Readonly<Record<string, string>> = { feature: "Feature", user_story: "User Story", bug: "Bug", task: "Task" };
const RELATIONSHIP_NAMES: Readonly<Record<string, string>> = {
  related: "related",
  predecessor: "predecessor",
  successor: "successor",
  duplicate: "duplicate",
  duplicate_of: "duplicate of",
  parent: "parent",
  child: "child",
};

/**
 * One activity entry as a sentence in three parts, rendered as
 * `<actor> <action> <#id title link> <detail>`:
 * "claude moved #12 Fix login to Done".
 */
export interface ActivitySentence {
  readonly action: string;
  readonly detail: string | null;
  /** A one-word category the view can map to an icon. */
  readonly kind: "created" | "status" | "assignee" | "edit" | "date" | "label" | "link" | "move" | "other";
  /** For status changes: the new status, so the view can show its glyph. */
  readonly status?: WorkStatus;
}

function parseRelationship(value: string | null): { name: string; itemId: number } | null {
  if (value === null) return null;
  try {
    const parsed: unknown = JSON.parse(value);
    if (isRecord(parsed) && typeof parsed.name === "string" && typeof parsed.itemId === "number") {
      return { name: parsed.name, itemId: parsed.itemId };
    }
  } catch {
    // fall through
  }
  return null;
}

function isWorkStatus(value: string | null): value is WorkStatus {
  return value === "todo" || value === "doing" || value === "blocked" || value === "done";
}

export function describeActivity(entry: Pick<ActivityEntry, "field" | "oldValue" | "newValue">, currentYear?: number): ActivitySentence {
  const { field, oldValue, newValue } = entry;
  switch (field) {
    case "created":
      return { action: "created", detail: null, kind: "created" };
    case "status": {
      const name = newValue !== null ? STATUS_NAMES[newValue] ?? newValue : "an unknown status";
      const base = { action: newValue === "done" ? "completed" : "moved", detail: newValue === "done" ? null : `to ${name}`, kind: "status" as const };
      return isWorkStatus(newValue) ? { ...base, status: newValue } : base;
    }
    case "priority":
      return { action: "set priority on", detail: `to ${newValue !== null ? PRIORITY_NAMES[newValue] ?? newValue : "none"}`, kind: "edit" };
    case "assignee":
      if (newValue === null || newValue === "(unassigned)") return { action: "unassigned", detail: null, kind: "assignee" };
      return { action: "assigned", detail: `to ${newValue}`, kind: "assignee" };
    case "title":
      return { action: "renamed", detail: oldValue !== null && oldValue !== "" ? `(was “${oldValue}”)` : null, kind: "edit" };
    case "body":
      return { action: "edited the description of", detail: null, kind: "edit" };
    case "type":
      return { action: "changed the type of", detail: `to ${newValue !== null ? TYPE_NAMES[newValue] ?? newValue : "none"}`, kind: "edit" };
    case "parent":
      if (newValue === null || newValue === "(none)") return { action: "moved", detail: "to the top level", kind: "move" };
      return { action: "moved", detail: `under ${newValue}`, kind: "move" };
    case "backlogPosition":
      return { action: "reordered", detail: null, kind: "move" };
    case "dueDate":
      if (newValue === null) return { action: "cleared the due date on", detail: null, kind: "date" };
      return { action: "set the due date on", detail: `to ${shortDate(newValue, currentYear)}`, kind: "date" };
    case "estimate": {
      if (newValue === null) return { action: "cleared the estimate on", detail: null, kind: "edit" };
      const points = Number(newValue);
      return { action: "estimated", detail: `at ${newValue} ${points === 1 ? "point" : "points"}`, kind: "edit" };
    }
    case "label.added":
      return { action: `added label ${newValue ?? "?"} to`, detail: null, kind: "label" };
    case "label.removed":
      return { action: `removed label ${oldValue ?? "?"} from`, detail: null, kind: "label" };
    case "relationship.added": {
      const link = parseRelationship(newValue);
      if (link === null) return { action: "linked", detail: null, kind: "link" };
      return { action: "linked", detail: `to #${link.itemId} as ${RELATIONSHIP_NAMES[link.name] ?? link.name}`, kind: "link" };
    }
    case "relationship.removed": {
      const link = parseRelationship(oldValue);
      if (link === null) return { action: "unlinked", detail: null, kind: "link" };
      return { action: "unlinked", detail: `from #${link.itemId}`, kind: "link" };
    }
    default:
      return { action: `updated ${field} on`, detail: null, kind: "other" };
  }
}

/** The whole sentence as plain text (used for accessible names and tests). */
export function activityText(entry: ActivityEntry, currentYear?: number): string {
  const sentence = describeActivity(entry, currentYear);
  return [entry.actorName, sentence.action, `#${entry.itemId} ${entry.itemTitle}`, sentence.detail].filter((part) => part !== null && part !== "").join(" ");
}
