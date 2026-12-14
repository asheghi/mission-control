import type { StoredItemLinkKind, ItemLinkDirection, ItemRelationshipName } from "../types";

/**
 * Maps a stored link kind and its direction relative to the requested item to
 * the relationship name that item sees. `related` is symmetric, so both
 * directions read as the same name.
 */
export const RELATIONSHIPS_BY_LINK: Readonly<
  Record<StoredItemLinkKind, Readonly<Record<ItemLinkDirection, ItemRelationshipName>>>
> = {
  related: { outgoing: "related", incoming: "related" },
  dependency: { outgoing: "successor", incoming: "predecessor" },
  duplicate: { outgoing: "duplicate_of", incoming: "duplicate" },
};
