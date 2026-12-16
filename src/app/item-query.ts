// Shared list-query interpretation for transports (REST + MCP): turn raw
// string/number fields into a service filter. Assignee accepts "unassigned",
// a numeric participant id, or a participant name (resolved case-insensitively
// here; unknown names mean "no matches", not an error).
import type { Actor } from "../domain/types";
import type { WorkboardService } from "./workboard";

export interface RawItemQuery {
  readonly status?: string | undefined;
  readonly type?: string | undefined;
  readonly assignee?: string | undefined;
  readonly label?: string | undefined;
  readonly q?: string | undefined;
  readonly dueBefore?: string | undefined;
  /** One priority, a comma list ("0,1"), or an array. */
  readonly priority?: string | number | readonly number[] | undefined;
  readonly dueFrom?: string | undefined;
  readonly dueTo?: string | undefined;
  /** "true"/"false" from a query string, or a boolean. */
  readonly hasDueDate?: string | boolean | undefined;
  readonly createdAfter?: string | undefined;
  readonly createdBefore?: string | undefined;
  readonly updatedAfter?: string | undefined;
  readonly updatedBefore?: string | undefined;
  readonly sort?: string | undefined;
  readonly limit?: number | undefined;
  readonly cursor?: string | undefined;
}

export interface ResolvedItemQuery {
  readonly filter: Record<string, unknown>;
  /** True when an assignee name could not be resolved: the list is empty. */
  readonly emptyResult: boolean;
}

function commaList(value: string): string | string[] {
  return value.includes(",") ? value.split(",").map((part) => part.trim()) : value;
}

function priorityList(value: string | number | readonly number[]): unknown {
  if (typeof value !== "string") return value;
  const parts = value.split(",").map((part) => (/^\d+$/.test(part.trim()) ? Number(part.trim()) : part));
  return parts.length === 1 ? parts[0] : parts;
}

export function resolveItemQuery(service: WorkboardService, actor: Actor, raw: RawItemQuery): ResolvedItemQuery {
  const filter: Record<string, unknown> = {};
  let emptyResult = false;

  // "todo,doing" means either status; a single value stays a single value.
  if (raw.status !== undefined) filter.status = commaList(raw.status);
  if (raw.type !== undefined) filter.type = commaList(raw.type);
  if (raw.priority !== undefined) filter.priority = priorityList(raw.priority);

  const assignee = raw.assignee;
  if (assignee !== undefined) {
    if (assignee === "unassigned") {
      filter.unassigned = true;
    } else if (/^\d+$/.test(assignee)) {
      filter.assigneeId = Number(assignee);
    } else {
      const lowered = assignee.toLowerCase();
      const match = service.listParticipants(actor).find((participant) => participant.name.toLowerCase() === lowered);
      if (match === undefined) {
        emptyResult = true;
      } else {
        filter.assigneeId = match.id;
      }
    }
  }

  if (raw.label !== undefined) filter.labelName = raw.label;
  if (raw.q !== undefined) filter.q = raw.q;
  if (raw.dueBefore !== undefined) filter.dueBefore = raw.dueBefore;
  for (const key of ["dueFrom", "dueTo", "createdAfter", "createdBefore", "updatedAfter", "updatedBefore", "sort"] as const) {
    const value = raw[key];
    if (value !== undefined) filter[key] = value;
  }
  if (raw.hasDueDate !== undefined) {
    // A query-string value other than true/false is passed on to fail validation.
    filter.hasDueDate = raw.hasDueDate === "true" ? true : raw.hasDueDate === "false" ? false : raw.hasDueDate;
  }
  if (raw.limit !== undefined) filter.limit = raw.limit;
  if (raw.cursor !== undefined) filter.cursor = raw.cursor;

  return { filter, emptyResult };
}
