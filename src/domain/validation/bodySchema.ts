import { z } from "zod";

export const bodySchema = z.string().max(100_000);
