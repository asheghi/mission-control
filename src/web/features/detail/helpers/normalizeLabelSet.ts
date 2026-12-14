import { LABEL_SET_MAX } from "../constants/LABEL_SET_MAX";
import { normalizeLabelName } from "./normalizeLabelName";

/**
 * Deduplicate and validate a whole label set before it is sent. Names that
 * cannot be sent are dropped, so an over-long or blank entry can never turn a
 * valid edit into a rejected request.
 */
export function normalizeLabelSet(names: readonly string[]): readonly string[] {
  const next: string[] = [];
  for (const raw of names) {
    const name = normalizeLabelName(raw);
    if (name === null || next.includes(name)) continue;
    next.push(name);
    if (next.length >= LABEL_SET_MAX) break;
  }
  return next;
}
