import { z } from "zod";

// Stored and wire values for work-item types. The order matches
// WORK_ITEM_TYPES so the accepted set and the domain constant cannot drift.
export const workItemTypeSchema = z.enum(["feature", "user_story", "bug", "task"]);
