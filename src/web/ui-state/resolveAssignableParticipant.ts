import { isRecord } from "../api/isRecord";

function idText(value: unknown): string {
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}

/**
 * The `<select>` value that actually represents `item`'s assignee.
 *
 * A select silently falls back to its first option when told a value it has no
 * option for — so after participants load (or fail to load), the control can sit
 * on "Unassigned" and lie about an item that *is* assigned. This returns the
 * matching option value, or "" when the roster does not contain that
 * participant, which the host applies explicitly instead of by accident.
 */
export function resolveAssignableParticipant(assignee: unknown, participants: unknown): string {
  const desired = isRecord(assignee) ? idText(assignee["id"]) : "";
  if (desired === "") return "";
  const roster: readonly unknown[] = Array.isArray(participants) ? participants : [];
  const known = roster.some((participant) => isRecord(participant) && idText(participant["id"]) === desired);
  return known ? desired : "";
}
