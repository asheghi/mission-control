/** Which date a facet filters on. "due" is a calendar date; the others are instants. */
export type DateFacetField = "due" | "created" | "updated";

export type DuePreset = "overdue" | "today" | "next7" | "next30" | "none" | "any";
export type PastPreset = "today" | "7d" | "30d" | "90d";

/**
 * A parsed date facet value. In the URL it is one string: a preset name
 * (`overdue`, `7d`) or an inclusive range of local dates `from..to`, where
 * either end may be empty (`2026-12-01..`).
 */
export type DateFacet =
  | { readonly kind: "preset"; readonly preset: string }
  | { readonly kind: "range"; readonly from: string; readonly to: string };
