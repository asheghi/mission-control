import { z } from "zod";
import { bodySchema } from "../validation/bodySchema";
import { estimateSchema } from "../validation/estimateSchema";
import { labelNameSchema } from "../validation/labelNameSchema";
import { prioritySchema } from "../validation/prioritySchema";
import { titleSchema } from "../validation/titleSchema";
import { workItemTypeSchema } from "../validation/workItemTypeSchema";
import type { WorkTreeNode } from "./types";

// Recursive, so the type is declared up front for z.lazy. Depth and total
// count are enforced by workTreeSchema, which sees the whole tree.
export const workTreeNodeSchema: z.ZodType<WorkTreeNode> = z.lazy(() =>
  z.strictObject({
    title: titleSchema,
    body: bodySchema.optional().default(""),
    type: workItemTypeSchema,
    priority: prioritySchema.optional().default(2),
    estimate: estimateSchema.nullable().optional().default(null),
    labels: z.array(labelNameSchema).max(20).optional().default([]),
    children: z.array(workTreeNodeSchema).max(50).optional().default([]),
  }),
);
