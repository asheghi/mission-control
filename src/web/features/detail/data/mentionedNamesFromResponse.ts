import { isRecord } from "./isRecord";
import { participantFromValue } from "./participantFromValue";

export function mentionedNamesFromResponse(response: unknown): readonly string[] | null {
  if (!isRecord(response) || !isRecord(response.data) || !Array.isArray(response.data.mentionedParticipants)) return null;
  const names: string[] = [];
  for (const candidate of response.data.mentionedParticipants) {
    const participant = participantFromValue(candidate);
    if (participant === null) return null;
    names.push(participant.name);
  }
  return names;
}
