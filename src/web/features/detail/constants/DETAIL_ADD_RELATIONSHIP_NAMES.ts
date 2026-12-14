import type { ItemRelationshipName } from "../../../../domain/types";

/**
 * Relationship names a user can create from the detail view.
 *
 * `parent` and `child` are deliberately absent: the hierarchy is structural —
 * it is what puts an item in the backlog tree — and it has its own control, so
 * offering it here would give one field two entry points that can disagree.
 */
export const DETAIL_ADD_RELATIONSHIP_NAMES = [
  "related",
  "predecessor",
  "successor",
  "duplicate",
  "duplicate_of",
] as const satisfies readonly Exclude<ItemRelationshipName, "parent" | "child">[];
