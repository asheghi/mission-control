import { DATE_PRESETS } from "./DATE_PRESETS";
import { parseDateFacet } from "./parseDateFacet";
import type { DateFacetField } from "./types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function short(date: string): string {
  const [year = "", month = "1", day = "1"] = date.split("-");
  return `${MONTHS[Number(month) - 1] ?? ""} ${Number(day)}${year !== String(new Date().getFullYear()) ? `, ${year}` : ""}`;
}

/** What the facet button shows for a value, or "" when nothing is selected. */
export function dateFacetLabel(field: DateFacetField, value: string): string {
  const facet = parseDateFacet(field, value);
  if (facet === null) return "";
  if (facet.kind === "preset") {
    const presets = field === "due" ? DATE_PRESETS.due : DATE_PRESETS.past;
    return presets.find((preset) => preset.value === facet.preset)?.label ?? facet.preset;
  }
  if (facet.from !== "" && facet.to !== "") return facet.from === facet.to ? short(facet.from) : `${short(facet.from)} – ${short(facet.to)}`;
  return facet.from !== "" ? `From ${short(facet.from)}` : `Until ${short(facet.to)}`;
}
