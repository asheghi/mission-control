import type { DetailLabel } from "../types";
import { isRecord } from "./isRecord";
import { labelFromValue } from "./labelFromValue";

export function labelsFromResponse(response: unknown): readonly DetailLabel[] | null {
  if (!isRecord(response) || !Array.isArray(response.data)) return null;
  const labels: DetailLabel[] = [];
  const names = new Set<string>();
  for (const candidate of response.data) {
    const label = labelFromValue(candidate);
    if (label === null || names.has(label.name)) return null;
    names.add(label.name);
    labels.push(label);
  }
  return labels;
}
