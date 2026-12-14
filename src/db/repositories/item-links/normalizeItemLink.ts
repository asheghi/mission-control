import { ValidationError } from "../../../domain/errors/ValidationError";
import type { StoredItemLinkKind } from "../../../domain/types";
import { requireKind } from "./requireKind";
import { requireId } from "./requireId";

export function normalizeItemLink(
  kind: StoredItemLinkKind,
  sourceItemId: number,
  targetItemId: number,
): { readonly sourceItemId: number; readonly targetItemId: number } {
  requireKind(kind);
  requireId(sourceItemId, "sourceItemId");
  requireId(targetItemId, "targetItemId");
  if (sourceItemId === targetItemId) throw new ValidationError("An item cannot be linked to itself.");
  if (kind === "related" && sourceItemId > targetItemId) {
    return { sourceItemId: targetItemId, targetItemId: sourceItemId };
  }
  return { sourceItemId, targetItemId };
}
