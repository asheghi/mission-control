import type { ComposeModel } from "../types";

const MODEL_ID_LINE = /^[A-Za-z0-9._-]+\/\S+$/;

function variantsOf(json: string): string[] {
  try {
    const parsed: unknown = JSON.parse(json);
    if (typeof parsed !== "object" || parsed === null) return [];
    const variants = (parsed as { variants?: unknown }).variants;
    return typeof variants === "object" && variants !== null ? Object.keys(variants) : [];
  } catch {
    return [];
  }
}

/**
 * Reads `opencode models --verbose`: each model is a `provider/model` line
 * followed by its metadata as pretty-printed JSON. A model's `variants` are its
 * reasoning levels (`opencode run --variant`). Plain `opencode models` output
 * (ids only) parses too, just without levels.
 */
export function parseOpencodeModels(stdout: string): ComposeModel[] {
  const result: ComposeModel[] = [];
  let currentId: string | null = null;
  let buffer: string[] = [];
  const flush = (): void => {
    if (currentId === null) return;
    result.push({ id: currentId, label: currentId, efforts: variantsOf(buffer.join("\n")), defaultEffort: null });
  };
  for (const line of stdout.split("\n")) {
    if (MODEL_ID_LINE.test(line.trim())) {
      flush();
      currentId = line.trim();
      buffer = [];
    } else {
      buffer.push(line);
    }
  }
  flush();
  return result;
}
