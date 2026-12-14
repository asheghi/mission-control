import { isPositiveId } from "../../../lib/isPositiveId";
import { isRecord } from "../../../lib/isRecord";
import type { ListParticipant } from "../types";
import { isParticipantKind } from "./isParticipantKind";

export function participantsFromResponse(response: unknown): readonly ListParticipant[] | null {
  if (!isRecord(response) || !Array.isArray(response.data)) return null;
  const participants: ListParticipant[] = [];
  for (const candidate of response.data as unknown[]) {
    if (!isRecord(candidate)
      || !isPositiveId(candidate.id)
      || typeof candidate.name !== "string"
      || !isParticipantKind(candidate.kind)) return null;
    participants.push({ id: candidate.id, name: candidate.name, kind: candidate.kind });
  }
  return participants;
}
