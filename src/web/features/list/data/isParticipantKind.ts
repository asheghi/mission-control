export function isParticipantKind(value: unknown): value is "human" | "agent" {
  return value === "human" || value === "agent";
}
