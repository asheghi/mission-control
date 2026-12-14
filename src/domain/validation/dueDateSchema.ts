import { z } from "zod";

/**
 * A calendar date, YYYY-MM-DD. The round trip through Date rejects impossible
 * days (2026-02-30) that the shape alone would let through.
 */
export const dueDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a YYYY-MM-DD date.").refine((value) => {
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}, "Use a real calendar date.");
