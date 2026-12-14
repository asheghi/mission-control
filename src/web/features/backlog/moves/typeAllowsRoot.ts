import type { BacklogItem } from "../types";

/** A Task cannot live at the top level; every other type can. */
export function typeAllowsRoot(item: BacklogItem): boolean {
  return item.type !== "task";
}
