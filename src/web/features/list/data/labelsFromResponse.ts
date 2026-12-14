import { isRecord } from "../../../lib/isRecord";
import type { ListLabel } from "../types";
import { labelFromValue } from "./labelFromValue";

export function labelsFromResponse(response: unknown): readonly ListLabel[] | null {
  if (!isRecord(response) || !Array.isArray(response.data)) return null;
  const labels: ListLabel[] = [];
  for (const candidate of response.data as unknown[]) {
    const label = labelFromValue(candidate);
    if (label === null) return null;
    labels.push(label);
  }
  return labels;
}
