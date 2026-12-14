import type { Database } from "bun:sqlite";
import { NotFoundError } from "../../domain/errors/NotFoundError";
import { ValidationError } from "../../domain/errors/ValidationError";
import { getItemById } from "../../db/repositories/items/getItemById";

export function resolveOptionalParent(
  db: Database,
  parentId: number | null | undefined,
  itemId?: number,
): number | null {
  if (parentId === undefined || parentId === null) return null;
  if (itemId !== undefined && parentId === itemId) {
    throw new ValidationError("An item cannot be its own parent.");
  }
  let candidate = getItemById(db, parentId);
  if (candidate === null) throw new NotFoundError("item", parentId);
  const seen = new Set<number>();
  while (candidate !== null) {
    if (itemId !== undefined && candidate.id === itemId) {
      throw new ValidationError("Item relationships cannot contain a cycle.");
    }
    if (seen.has(candidate.id)) throw new ValidationError("Item relationships cannot contain a cycle.");
    seen.add(candidate.id);
    candidate = candidate.parent_id === null ? null : getItemById(db, candidate.parent_id);
  }
  return parentId;
}
