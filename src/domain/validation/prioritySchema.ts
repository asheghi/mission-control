import { z } from "zod";

export const prioritySchema = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]);
