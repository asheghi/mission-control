import type { Actor } from "../domain/types";
import type { WorkboardService } from "../app/workboard";
import { fail } from "./fail";

export function resolveAssigneeArg(service: WorkboardService, actor: Actor, raw: string | undefined): number | null {
  if (raw === undefined || raw === "unassigned") return null;
  if (/^\d+$/.test(raw)) return Number(raw);
  const lowered = raw.toLowerCase();
  const match = service.listParticipants(actor).find((participant) => participant.name.toLowerCase() === lowered);
  if (match === undefined) fail(`no participant named '${raw}'`);
  return match.id;
}
