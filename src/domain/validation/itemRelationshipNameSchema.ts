import { z } from "zod";

// Relationship names as a caller expresses them relative to one item. The
// hierarchy names (parent/child) are structural and are not link relations.
export const itemRelationshipNameSchema = z.enum([
  "related",
  "predecessor",
  "successor",
  "duplicate",
  "duplicate_of",
]);
