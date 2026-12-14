import { z } from "zod";

export const colorSchema = z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Use a six-digit hexadecimal color.");
