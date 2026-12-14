import { isRecord } from "../../../lib/isRecord";
import type { WorkStatus } from "../../../../domain/types";
import { shortDate } from "./shortDate";
import type { ActivityEntry, ActivitySentence } from "./types";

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
