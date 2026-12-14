import { z } from "zod";

export const labelNameSchema = z.string().trim().min(1).max(64);
