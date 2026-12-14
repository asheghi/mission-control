import type { Database } from "bun:sqlite";
import { ValidationError } from "../../../domain/errors/ValidationError";

export function deleteItemLink(db: Database, id: number): boolean {
  if (!Number.isSafeInteger(id) || id <= 0) throw new ValidationError("relationshipId must be positive.");
  return db.query("DELETE FROM item_links WHERE id = ?").run(id).changes > 0;
}
