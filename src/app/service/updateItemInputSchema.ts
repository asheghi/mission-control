import { z } from "zod";
import { bodySchema } from "../../domain/validation/bodySchema";
import { dueDateSchema } from "../../domain/validation/dueDateSchema";
import { estimateSchema } from "../../domain/validation/estimateSchema";
import { labelNameSchema } from "../../domain/validation/labelNameSchema";
import { positiveIdSchema } from "../../domain/validation/positiveIdSchema";
import { prioritySchema } from "../../domain/validation/prioritySchema";
import { titleSchema } from "../../domain/validation/titleSchema";
import { workItemTypeSchema } from "../../domain/validation/workItemTypeSchema";
import { workStatusSchema } from "../../domain/validation/workStatusSchema";

export const updateItemInputSchema = z
  .strictObject({
    title: titleSchema.optional(),
    body: bodySchema.optional(),
    status: workStatusSchema.optional(),
    priority: prioritySchema.optional(),
    assigneeId: positiveIdSchema.nullable().optional(),
    parentId: positiveIdSchema.nullable().optional(),
    type: workItemTypeSchema.optional(),
    labels: z.array(labelNameSchema).max(20).optional(),
    dueDate: dueDateSchema.nullable().optional(),
    estimate: estimateSchema.nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, "Provide at least one field to update.");

export type ParsedItemPatch = z.infer<typeof updateItemInputSchema>;
