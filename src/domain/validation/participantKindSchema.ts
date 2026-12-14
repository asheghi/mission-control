import { z } from "zod";

export const participantKindSchema = z.enum(["human", "agent"]);
