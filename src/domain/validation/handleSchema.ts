import { z } from "zod";

export const handleSchema = z.string().trim().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/, "Use a 1-64 character ASCII handle.");
