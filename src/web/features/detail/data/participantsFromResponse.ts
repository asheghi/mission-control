import type { DetailParticipant } from "../types";
import { isRecord } from "./isRecord";
import { participantFromValue } from "./participantFromValue";

export function participantsFromResponse(response: unknown): readonly DetailParticipant[] | null {
  if (!isRecord(response) || !Array.isArray(response.data)) return null;
  const participants: DetailParticipant[] = [];
  const ids = new Set<number>();
  for (const candidate of response.data) {
    const participant = participantFromValue(candidate);
    if (participant === null || ids.has(participant.id)) return null;
    ids.add(participant.id);
    participants.push(participant);
  }
  return participants;
}
