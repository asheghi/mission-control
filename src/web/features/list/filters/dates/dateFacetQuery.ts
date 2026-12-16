import { addDays } from "../../../../lib/dates/addDays";
import { parseDateFacet } from "./parseDateFacet";
import type { DateFacetField } from "./types";

/** The instant a local calendar day starts, as the server's ISO-8601 UTC text. */
function startOfLocalDay(date: string): string {
  const [year = 1970, month = 1, day = 1] = date.split("-").map(Number);
  return new Date(year, month - 1, day).toISOString();
}

const PAST_DAYS: Readonly<Record<string, number>> = { today: 0, "7d": 6, "30d": 29, "90d": 89 };

function dueQuery(value: string, today: string): Record<string, string> {
  const facet = parseDateFacet("due", value);
  if (facet === null) return {};
  if (facet.kind === "range") {
    return { ...(facet.from !== "" ? { dueFrom: facet.from } : {}), ...(facet.to !== "" ? { dueTo: facet.to } : {}) };
  }
  switch (facet.preset) {
    case "overdue": return { dueBefore: today };
    case "today": return { dueFrom: today, dueTo: today };
    case "next7": return { dueFrom: today, dueTo: addDays(today, 6) };
    case "next30": return { dueFrom: today, dueTo: addDays(today, 29) };
    case "none": return { hasDueDate: "false" };
    default: return { hasDueDate: "true" };
  }
}

/**
 * The `GET /api/items` parameters for one date facet. Due dates compare as
 * calendar dates; created/updated become half-open instant bounds covering
 * whole local days ("Last 7 days" = today and the six days before it).
 */
export function dateFacetQuery(field: DateFacetField, value: string, today: string): Record<string, string> {
  if (field === "due") return dueQuery(value, today);
  const facet = parseDateFacet(field, value);
  if (facet === null) return {};
  const from = facet.kind === "range" ? facet.from : addDays(today, -(PAST_DAYS[facet.preset] ?? 0));
  const to = facet.kind === "range" ? facet.to : "";
  return {
    ...(from !== "" ? { [`${field}After`]: startOfLocalDay(from) } : {}),
    ...(to !== "" ? { [`${field}Before`]: startOfLocalDay(addDays(to, 1)) } : {}),
  };
}
