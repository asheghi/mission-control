import { listItems } from "../../../api/listItems";
import { CSV_EXPORT_CAP } from "../csv/CSV_EXPORT_CAP";
import { tablePageFromResponse } from "../data/tablePageFromResponse";
import type { TableItem } from "../types";
import { LIST_ERRORS } from "./LIST_ERRORS";
import { LIST_LIMITS } from "./LIST_LIMITS";

/** Page through the filtered list until it ends or the export cap is reached. */
export async function collectExportRows(
  query: Record<string, string>,
  active: () => boolean,
): Promise<{ rows: TableItem[]; capped: boolean }> {
  const rows: TableItem[] = [];
  const seen = new Set<number>();
  const cursors = new Set<string>();
  let cursor: string | null = null;
  let capped = false;
  do {
    const params: Record<string, string | number> = { ...query, limit: LIST_LIMITS.exportPageSize };
    if (cursor !== null) params.cursor = cursor;
    const page = tablePageFromResponse(await listItems(params));
    if (page === null) throw new Error(LIST_ERRORS.data);
    for (const item of page.items) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      rows.push(item);
    }
    cursor = page.nextCursor;
    if (cursor !== null && cursors.has(cursor)) throw new Error(LIST_ERRORS.pagination);
    if (cursor !== null) cursors.add(cursor);
    if (rows.length >= CSV_EXPORT_CAP) {
      capped = cursor !== null || rows.length > CSV_EXPORT_CAP;
      break;
    }
  } while (cursor !== null && active());
  return { rows, capped };
}
