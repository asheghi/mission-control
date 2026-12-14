import type { RelationshipGroupSpec } from "../types";

/**
 * Every relationship group, in the order the view renders them, and a single
 * source of truth for which groups are removable.
 */
export const DETAIL_RELATIONSHIP_GROUPS: readonly RelationshipGroupSpec[] = [
  { key: "related", name: "related", removable: true },
  { key: "predecessors", name: "predecessor", removable: true },
  { key: "successors", name: "successor", removable: true },
  { key: "duplicates", name: "duplicate", removable: true },
];
