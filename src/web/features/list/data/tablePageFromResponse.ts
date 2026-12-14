import { isRecord } from "../../../lib/isRecord";
import type { TableItem, TablePage } from "../types";
import { listPageFromResponse } from "./listPageFromResponse";
import { planningFromValue } from "./planningFromValue";

/** `listPageFromResponse` plus each row's planning fields. */
export function tablePageFromResponse(response: unknown): TablePage | null {
  const page = listPageFromResponse(response);
  if (page === null || !isRecord(response) || !Array.isArray(response.data)) return null;
  const rows = response.data as unknown[];
  const items: TableItem[] = [];
  for (let index = 0; index < page.items.length; index += 1) {
    const item = page.items[index];
    const planning = planningFromValue(rows[index]);
    if (item === undefined || planning === null) return null;
    items.push({ ...item, ...planning });
  }
  return { items, nextCursor: page.nextCursor };
}
