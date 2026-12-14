import type { DetailLabel } from "../types";
import { isRecord } from "./isRecord";
import { isId } from "./isId";

export function labelFromValue(value: unknown): DetailLabel | null {
  if (!isRecord(value) || !isId(value.id) || typeof value.name !== "string" || typeof value.color !== "string") return null;
  return { id: value.id, name: value.name, color: value.color };
}
