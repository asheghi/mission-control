import type { ItemRelationshipName } from "../../../../domain/types";

/**
 * The `duplicate_of` group. It is the mirror image of `duplicates` and is the
 * only group whose state holds a single relationship rather than a list, so it
 * cannot be folded into `DETAIL_RELATIONSHIP_GROUPS`.
 */
export const DETAIL_DUPLICATE_OF_NAME: ItemRelationshipName = "duplicate_of";
