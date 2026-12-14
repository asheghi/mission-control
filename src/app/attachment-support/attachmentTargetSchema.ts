import { z } from "zod";
import { positiveIdSchema } from "../../domain/validation/positiveIdSchema";

/**
 * Exactly one parent. A file belongs to an item or to a comment; the database
 * CHECK is the authority, and this rejects the ambiguity earlier with a better
 * message than a constraint error.
 */
export const attachmentTargetSchema = z
  .strictObject({
    itemId: positiveIdSchema.optional(),
    commentId: positiveIdSchema.optional(),
  })
  .refine((value) => (value.itemId === undefined) !== (value.commentId === undefined), {
    error: "Provide exactly one of itemId or commentId.",
  });
