import { z } from "zod";

export const commentBodySchema = z.string().max(100_000).refine((value) => value.trim().length > 0, "Comment body must not be blank.");
