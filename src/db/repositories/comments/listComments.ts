import type { Database } from "bun:sqlite";
import { decodeCreatedAtIdCursor } from "../../cursor/decodeCreatedAtIdCursor";
import { encodeCursor } from "../../cursor/encodeCursor";
import type { CommentJoinedRow } from "../comments";

const COMMENT_SELECT =
  "SELECT c.id, c.item_id, c.author_id, c.body, c.created_at, c.edited_at, p.name AS author_name, p.kind AS author_kind " +
  "FROM comments c JOIN participants p ON p.id = c.author_id";

// Oldest first, deterministic (created_at ASC, id ASC) with an encoded cursor.
export function listComments(
  db: Database,
  itemId: number,
  options: { readonly limit: number; readonly cursor?: string | null },
): { readonly comments: CommentJoinedRow[]; readonly nextCursor: string | null } {
  const cursor = options.cursor ? decodeCreatedAtIdCursor(options.cursor) : null;
  const conditions: string[] = ["c.item_id = ?"];
  const params: Array<string | number> = [itemId];
  if (cursor) {
    conditions.push("(c.created_at > ? OR (c.created_at = ? AND c.id > ?))");
    params.push(cursor.createdAt, cursor.createdAt, cursor.id);
  }
  const rows = db
    .query(`${COMMENT_SELECT} WHERE ${conditions.join(" AND ")} ORDER BY c.created_at ASC, c.id ASC LIMIT ?`)
    .all(...params, options.limit) as CommentJoinedRow[];

  let nextCursor: string | null = null;
  if (rows.length === options.limit) {
    const last = rows[rows.length - 1];
    if (last) nextCursor = encodeCursor([last.created_at, last.id]);
  }
  return { comments: rows, nextCursor };
}
