import { ValidationError } from "../../domain/errors/ValidationError";
import type { ItemRelationshipName, StoredItemLinkKind } from "../../domain/types";

export function relationshipStorage(
  name: ItemRelationshipName,
  itemId: number,
  otherItemId: number,
): { readonly kind: StoredItemLinkKind; readonly sourceItemId: number; readonly targetItemId: number } {
  switch (name) {
    case "related":
      return { kind: "related", sourceItemId: itemId, targetItemId: otherItemId };
    case "successor":
      return { kind: "dependency", sourceItemId: itemId, targetItemId: otherItemId };
    case "predecessor":
      return { kind: "dependency", sourceItemId: otherItemId, targetItemId: itemId };
    case "duplicate_of":
      return { kind: "duplicate", sourceItemId: itemId, targetItemId: otherItemId };
    case "duplicate":
      return { kind: "duplicate", sourceItemId: otherItemId, targetItemId: itemId };
    case "parent":
    case "child":
      throw new ValidationError("Parent and child relationships must be changed through parentId.");
  }
}
