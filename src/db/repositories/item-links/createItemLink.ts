import type { Database } from "bun:sqlite";
import { ConflictError } from "../../../domain/errors/ConflictError";
import { ValidationError } from "../../../domain/errors/ValidationError";
import type { StoredItemLinkKind } from "../../../domain/types";
import type { ItemLinkRow } from "../item-links";
import { normalizeItemLink } from "./normalizeItemLink";
import { isDependencyReachable } from "./isDependencyReachable";
import { COLUMNS } from "./COLUMNS";

function isDuplicateReachable(db: Database, fromItemId: number, toItemId: number): boolean {
  const row = db
    .query(
      `WITH RECURSIVE originals(id) AS (
         SELECT target_item_id FROM item_links
         WHERE kind = 'duplicate' AND source_item_id = ?
         UNION
         SELECT links.target_item_id
         FROM item_links links JOIN originals ON links.source_item_id = originals.id
         WHERE links.kind = 'duplicate'
       )
       SELECT 1 AS found FROM originals WHERE id = ? LIMIT 1`,
    )
    .get(fromItemId, toItemId);
  return row !== null;
}

export function createItemLink(
  db: Database,
  input: {
    readonly kind: StoredItemLinkKind;
    readonly sourceItemId: number;
    readonly targetItemId: number;
    readonly createdBy: number;
    readonly createdAt: string;
  },
): ItemLinkRow {
  const endpoints = normalizeItemLink(input.kind, input.sourceItemId, input.targetItemId);
  const existing = db
    .query(
      "SELECT id FROM item_links WHERE kind = ? AND source_item_id = ? AND target_item_id = ?",
    )
    .get(input.kind, endpoints.sourceItemId, endpoints.targetItemId);
  if (existing !== null) throw new ConflictError("This relationship already exists.");

  if (input.kind === "dependency" && isDependencyReachable(db, endpoints.targetItemId, endpoints.sourceItemId)) {
    throw new ConflictError("This dependency would create a cycle.");
  }
  if (input.kind === "duplicate") {
    const original = db
      .query("SELECT target_item_id FROM item_links WHERE kind = 'duplicate' AND source_item_id = ?")
      .get(endpoints.sourceItemId) as { target_item_id: number } | null;
    if (original !== null) throw new ConflictError("This item already duplicates another item.");
    if (isDuplicateReachable(db, endpoints.targetItemId, endpoints.sourceItemId)) {
      throw new ConflictError("This duplicate relationship would create a cycle.");
    }
  }

  try {
    return db
      .query(
        `INSERT INTO item_links (kind, source_item_id, target_item_id, created_by, created_at)
         VALUES (?, ?, ?, ?, ?) RETURNING ${COLUMNS}`,
      )
      .get(
        input.kind,
        endpoints.sourceItemId,
        endpoints.targetItemId,
        input.createdBy,
        input.createdAt,
      ) as ItemLinkRow;
  } catch (error) {
    if (error instanceof Error && /FOREIGN KEY constraint/.test(error.message)) {
      throw new ValidationError("A linked item or actor does not exist.");
    }
    throw error;
  }
}
