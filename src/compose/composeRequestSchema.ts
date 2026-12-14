import { z } from "zod";
import { positiveIdSchema } from "../domain/validation/positiveIdSchema";
import { COMPOSE_AGENT_IDS } from "./COMPOSE_AGENT_IDS";

// Model and effort names end up as CLI arguments. They are also checked against
// what the agent itself listed, but are restricted to a plain token alphabet
// (and may not start with "-") so no value can ever read as an option.
const cliToken = z.string().trim().min(1).max(200).regex(/^[A-Za-z0-9._:@][A-Za-z0-9._:@/+-]*$/, "Not a valid name.");

export const composeRequestSchema = z.strictObject({
  agent: z.enum(COMPOSE_AGENT_IDS),
  model: cliToken,
  effort: cliToken.nullable().optional().default(null),
  prompt: z.string().trim().min(1, "Describe the work to compose.").max(8000),
  parentId: positiveIdSchema.nullable().optional().default(null),
});
