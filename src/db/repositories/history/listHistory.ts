import type { Database } from "bun:sqlite";
import { decodeCreatedAtIdCursor } from "../../cursor/decodeCreatedAtIdCursor";
import { encodeCursor } from "../../cursor/encodeCursor";
import type { HistoryJoinedRow } from "../history";

export function listHistory(
  db: Database,
  itemId: number,
  options: { readonly limit: number; readonly cursor?: string | null },
): { readonly entries: HistoryJoinedRow[]; readonly nextCursor: string | null } {
  const cursor = options.cursor ? decodeCreatedAtIdCursor(options.cursor) : null;
  const conditions: string[] = ["h.item_id = ?"];
  const params: Array<string | number> = [itemId];
  if (cursor) {
    conditions.push("(h.created_at > ? OR (h.created_at = ? AND h.id > ?))");
    params.push(cursor.createdAt, cursor.createdAt, cursor.id);
  }
  const rows = db
    .query(
      "SELECT h.id, h.item_id, h.actor_id, h.field, h.old_value, h.new_value, h.created_at, p.name AS actor_name " +
        "FROM history h JOIN participants p ON p.id = h.actor_id " +
        `WHERE ${conditions.join(" AND ")} ORDER BY h.created_at ASC, h.id ASC LIMIT ?`,
    )
    .all(...params, options.limit) as HistoryJoinedRow[];

  let nextCursor: string | null = null;
  if (rows.length === options.limit) {
    const last = rows[rows.length - 1];
    if (last) nextCursor = encodeCursor([last.created_at, last.id]);
  }
  return { entries: rows, nextCursor };
}
