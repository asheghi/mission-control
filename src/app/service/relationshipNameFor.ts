import type { ItemLinkRow } from "../../db/repositories/item-links";
import { RELATIONSHIPS_BY_LINK } from "../../domain/types/RELATIONSHIPS_BY_LINK";
import type { ItemRelationshipName } from "../../domain/types";

export function relationshipNameFor(link: ItemLinkRow, itemId: number): ItemRelationshipName {
  const direction = link.source_item_id === itemId ? "outgoing" : "incoming";
  return RELATIONSHIPS_BY_LINK[link.kind][direction];
}
