// `listPageFromResponse` validates the core row the list has always rendered
// (and its tests pin that it drops everything else). The redesigned table also
// shows due date, estimate, and timestamps, so this second pass reads exactly
// those fields from the same raw rows. Missing fields mean "not set" (older
// servers); a present field of the wrong shape rejects the page, the same
// all-or-nothing rule as the core parser.
import { isRecord } from "../../../lib/isRecord";
import type { PlanningFields } from "../types";

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

function optionalInstant(value: unknown): string | null | undefined {
  if (value === undefined || value === null) return null;
  return typeof value === "string" && !Number.isNaN(Date.parse(value)) ? value : undefined;
}

export function planningFromValue(value: unknown): PlanningFields | null {
  if (!isRecord(value)) return null;
  const due = value.dueDate;
  const dueDate = due === undefined || due === null ? null : typeof due === "string" && DATE_ONLY.test(due) ? due : undefined;
  const raw = value.estimate;
  const estimate = raw === undefined || raw === null
    ? null
    : typeof raw === "number" && Number.isSafeInteger(raw) && raw >= 0 ? raw : undefined;
  const createdAt = optionalInstant(value.createdAt);
  const updatedAt = optionalInstant(value.updatedAt);
  const closedAt = optionalInstant(value.closedAt);
  if (dueDate === undefined || estimate === undefined || createdAt === undefined || updatedAt === undefined || closedAt === undefined) return null;
  return { dueDate, estimate, createdAt, updatedAt, closedAt };
}
