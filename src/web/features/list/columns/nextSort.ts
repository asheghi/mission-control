import { parseItemSort } from "../../../../domain/sort/parseItemSort";
import type { ItemSortField } from "../../../../domain/sort/types";

/** The list's effective sort when the URL names none. */
const DEFAULT_SORT = "-updated";

/**
 * A header click cycles: first direction → the other direction → back to the
 * default order. Returns the new `sort` value ("" is the default).
 */
export function nextSort(current: string, field: ItemSortField, firstDescending: boolean): string {
  const active = parseItemSort(current === "" ? DEFAULT_SORT : current);
  const first = `${firstDescending ? "-" : ""}${field}`;
  const second = `${firstDescending ? "" : "-"}${field}`;
  let next: string;
  if (active?.field !== field) next = first;
  else if (active.descending === firstDescending) next = second;
  else next = "";
  return next === DEFAULT_SORT ? "" : next;
}
