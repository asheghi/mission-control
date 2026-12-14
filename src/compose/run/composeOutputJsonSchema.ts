import { WORK_ITEM_TYPES } from "../../domain/types/WORK_ITEM_TYPES";
import { WORK_TREE_LIMITS } from "../../domain/work-tree/WORK_TREE_LIMITS";

type JsonSchema = Readonly<Record<string, unknown>>;

// Written out level by level instead of with $ref: every CLI's structured
// output mode accepts this plain form, and strict modes (Codex) require every
// property to be listed as required.
function nodeSchema(levelsLeft: number): JsonSchema {
  const properties: Record<string, JsonSchema> = {
    title: { type: "string", description: "Short imperative title, at most 120 characters." },
    body: { type: "string", description: "Markdown description: context, scope, and acceptance criteria." },
    type: { type: "string", enum: [...WORK_ITEM_TYPES] },
    priority: { type: "integer", enum: [0, 1, 2, 3], description: "0 = urgent, 1 = high, 2 = normal, 3 = low." },
    estimate: { type: ["integer", "null"], description: "Relative size in points, or null." },
    labels: { type: "array", items: { type: "string" } },
  };
  if (levelsLeft > 1) properties.children = { type: "array", items: nodeSchema(levelsLeft - 1) };
  return { type: "object", additionalProperties: false, properties, required: Object.keys(properties) };
}

/** The JSON shape every agent is asked to answer in. */
export function composeOutputJsonSchema(): JsonSchema {
  return {
    type: "object",
    additionalProperties: false,
    properties: {
      items: { type: "array", items: nodeSchema(WORK_TREE_LIMITS.maxDepth) },
      notes: { type: "string", description: "One or two sentences on assumptions made; empty if none." },
    },
    required: ["items", "notes"],
  };
}
