import { ITEM_SORT_FIELDS } from "./ITEM_SORT_FIELDS";
import type { ItemSort } from "./types";

/** `"-due"` → `{ field: "due", descending: true }`; null for anything else. */
export function parseItemSort(value: string): ItemSort | null {
  const descending = value.startsWith("-");
  const field = descending ? value.slice(1) : value;
  const match = ITEM_SORT_FIELDS.find((candidate) => candidate === field);
  return match === undefined ? null : { field: match, descending };
}
