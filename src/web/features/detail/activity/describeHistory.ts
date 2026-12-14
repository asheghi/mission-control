import { WORK_ITEM_TYPE_LABELS } from "../../../../domain/types/WORK_ITEM_TYPE_LABELS";
import type { DetailHistoryEntry } from "../types";
import type { HistoryDescription, HistoryKind } from "../activity";
import { lookup } from "./lookup";
import { STATUS_TEXT } from "./STATUS_TEXT";
import { PRIORITY_TEXT } from "./PRIORITY_TEXT";
import { UNASSIGNED } from "./UNASSIGNED";
import { NO_PARENT } from "./NO_PARENT";
import { formatCalendarDay } from "./formatCalendarDay";
import { points } from "./points";
import { relationshipText } from "./relationshipText";
import { relationshipVerb } from "./relationshipVerb";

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
