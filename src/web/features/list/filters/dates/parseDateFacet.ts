import { DATE_PRESETS } from "./DATE_PRESETS";
import type { DateFacet, DateFacetField } from "./types";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function realDate(value: string): boolean {
  if (!DATE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/** The facet a URL value names, or null when it names nothing valid (empty included). */
export function parseDateFacet(field: DateFacetField, value: string): DateFacet | null {
  const presets = field === "due" ? DATE_PRESETS.due : DATE_PRESETS.past;
  if (presets.some((preset) => preset.value === value)) return { kind: "preset", preset: value };
  const parts = value.split("..");
  if (parts.length !== 2) return null;
  const [from = "", to = ""] = parts;
  if (from === "" && to === "") return null;
  if ((from !== "" && !realDate(from)) || (to !== "" && !realDate(to))) return null;
  if (from !== "" && to !== "" && from > to) return null;
  return { kind: "range", from, to };
}
