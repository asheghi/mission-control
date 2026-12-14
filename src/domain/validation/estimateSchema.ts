import { z } from "zod";

/** Relative size in points. */
export const estimateSchema = z.number().int().min(0).max(999);
