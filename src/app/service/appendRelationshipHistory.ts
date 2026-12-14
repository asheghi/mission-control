import type { Database } from "bun:sqlite";
import type { ItemRelationshipName } from "../../domain/types";
import { appendHistory } from "../../db/repositories/history/appendHistory";
import { updateItem as updateItemRow } from "../../db/repositories/items/updateItem";

export function appendRelationshipHistory(
  db: Database,
  actorId: number,
  itemId: number,
  field: "relationship.added" | "relationship.removed",
  name: ItemRelationshipName,
  otherItemId: number,
  createdAt: string,
): void {
  const descriptor = JSON.stringify({ name, itemId: otherItemId });
  appendHistory(db, {
    itemId,
    actorId,
    field,
    oldValue: field === "relationship.removed" ? descriptor : null,
    newValue: field === "relationship.added" ? descriptor : null,
    createdAt,
  });
  updateItemRow(db, itemId, {}, createdAt);
}
