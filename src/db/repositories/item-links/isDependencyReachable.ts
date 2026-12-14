import type { Database } from "bun:sqlite";
import { requireId } from "./requireId";

export function isDependencyReachable(db: Database, fromItemId: number, toItemId: number): boolean {
  requireId(fromItemId, "fromItemId");
  requireId(toItemId, "toItemId");
  if (fromItemId === toItemId) return true;
  const row = db
    .query(
      `WITH RECURSIVE reachable(id) AS (
         SELECT target_item_id FROM item_links
         WHERE kind = 'dependency' AND source_item_id = ?
         UNION
         SELECT links.target_item_id
         FROM item_links links JOIN reachable ON links.source_item_id = reachable.id
         WHERE links.kind = 'dependency'
       )
       SELECT 1 AS found FROM reachable WHERE id = ? LIMIT 1`,
    )
    .get(fromItemId, toItemId);
  return row !== null;
}
