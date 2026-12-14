import type { ItemRelationshipName } from "../types";

/** Human-readable labels for relative relationship names. */
export const ITEM_RELATIONSHIP_LABELS: Readonly<Record<ItemRelationshipName, string>> = {
  parent: "Parent",
  child: "Child",
  related: "Related",
  predecessor: "Predecessor",
  successor: "Successor",
  duplicate: "Duplicate",
  duplicate_of: "Duplicate Of",
};
