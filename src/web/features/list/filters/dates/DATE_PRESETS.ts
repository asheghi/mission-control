import type { DuePreset, PastPreset } from "./types";

/** Preset choices per facet, in menu order. Relative presets are re-evaluated against today on every load. */
export const DATE_PRESETS: {
  readonly due: readonly { readonly value: DuePreset; readonly label: string }[];
  readonly past: readonly { readonly value: PastPreset; readonly label: string }[];
} = {
  due: [
    { value: "overdue", label: "Overdue" },
    { value: "today", label: "Due today" },
    { value: "next7", label: "Due in the next 7 days" },
    { value: "next30", label: "Due in the next 30 days" },
    { value: "any", label: "Has a due date" },
    { value: "none", label: "No due date" },
  ],
  past: [
    { value: "today", label: "Today" },
    { value: "7d", label: "Last 7 days" },
    { value: "30d", label: "Last 30 days" },
    { value: "90d", label: "Last 90 days" },
  ],
};
