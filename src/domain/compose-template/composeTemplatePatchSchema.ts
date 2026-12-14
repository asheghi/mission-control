import { z } from "zod";

// A string replaces a field; null resets it to the built-in default; an
// omitted field is left alone. Instructions cannot be blank (reset instead);
// an empty body format means "no particular format".
export const composeTemplatePatchSchema = z
  .strictObject({
    instructions: z.string().trim().min(1, "Instructions cannot be empty; reset them instead.").max(8000).nullable().optional(),
    bodyFormat: z.string().trim().max(4000).nullable().optional(),
  })
  .refine((patch) => patch.instructions !== undefined || patch.bodyFormat !== undefined, "Nothing to change.");
