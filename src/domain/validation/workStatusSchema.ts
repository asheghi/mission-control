import { z } from "zod";

export const workStatusSchema = z.enum(["todo", "doing", "blocked", "done"]);
