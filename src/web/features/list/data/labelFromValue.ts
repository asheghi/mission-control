import { isPositiveId } from "../../../lib/isPositiveId";
import { isRecord } from "../../../lib/isRecord";
import type { ListLabel } from "../types";

export function labelFromValue(value: unknown): ListLabel | null {
  if (!isRecord(value) || !isPositiveId(value.id) || typeof value.name !== "string") return null;
  return { id: value.id, name: value.name };
}
