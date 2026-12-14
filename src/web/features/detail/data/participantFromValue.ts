import type { DetailParticipant } from "../types";
import { isRecord } from "./isRecord";
import { isId } from "./isId";

export function participantFromValue(value: unknown): DetailParticipant | null {
  if (!isRecord(value) || !isId(value.id) || typeof value.name !== "string"
    || (value.kind !== "human" && value.kind !== "agent")) return null;
  return { id: value.id, name: value.name, kind: value.kind };
}
