import type { ComposeModel } from "../types";

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function effortOf(level: unknown): string | null {
  if (typeof level === "string") return level;
  const effort = asRecord(level)?.effort;
  return typeof effort === "string" ? effort : null;
}

/**
 * Reads `codex debug models` (the raw catalog) into the models a user can pick:
 * only those the catalog marks visible in Codex's own picker.
 */
export function parseCodexModels(stdout: string): ComposeModel[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stdout);
  } catch {
    return [];
  }
  const models = asRecord(parsed)?.models;
  if (!Array.isArray(models)) return [];
  const result: ComposeModel[] = [];
  for (const entry of models) {
    const model = asRecord(entry);
    if (model === null || typeof model.slug !== "string" || model.visibility !== "list") continue;
    const levels = Array.isArray(model.supported_reasoning_levels) ? model.supported_reasoning_levels : [];
    const efforts = levels.map(effortOf).filter((effort): effort is string => effort !== null);
    const fallback = typeof model.default_reasoning_level === "string" ? model.default_reasoning_level : null;
    result.push({
      id: model.slug,
      label: typeof model.display_name === "string" ? model.display_name : model.slug,
      efforts,
      defaultEffort: fallback !== null && efforts.includes(fallback) ? fallback : null,
    });
  }
  return result;
}
