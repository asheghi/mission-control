import { planningFromValue } from "../../list/data/planningFromValue";
import type { MineRow, MineRowsPage } from "../types";
import { minePageFromResponse } from "./minePageFromResponse";

/** `minePageFromResponse` plus each item's due date, estimate, and timestamps. */
export function mineRowsFromResponse(value: unknown): MineRowsPage | null {
  const page = minePageFromResponse(value);
  if (page === null) return null;
  const wrappers = (value as { data: unknown[] }).data;
  const rows: MineRow[] = [];
  for (let index = 0; index < page.items.length; index += 1) {
    const entry = page.items[index];
    const wrapper = wrappers[index] as { item?: unknown } | undefined;
    const planning = planningFromValue(wrapper?.item);
    if (entry === undefined || planning === null) return null;
    rows.push({ item: { ...entry.item, ...planning }, assigned: entry.assigned, mentioned: entry.mentioned });
  }
  return { rows, nextCursor: page.nextCursor };
}
