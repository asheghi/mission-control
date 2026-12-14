import type { Database } from "bun:sqlite";
import { getItemById } from "../../db/repositories/items/getItemById";

export function describeParent(db: Database, parentId: number | null): string {
  if (parentId === null) return "(none)";
  const parent = getItemById(db, parentId);
  return parent === null ? "(none)" : `#${parent.id} ${parent.title}`;
}
