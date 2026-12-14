// Local (process-owner-trusted) actor resolution, shared by the CLI and the
// stdio MCP server: the participant name comes from --as / WORKBOARD_USER /
// default "local" — never from a request body.
import type { Actor } from "../domain/types";
import { LOCAL_ACTOR_BOOTSTRAP } from "./LOCAL_ACTOR_BOOTSTRAP";
import type { WorkboardService } from "./workboard";

export function resolveLocalActor(service: WorkboardService, name: string): Actor {
  const bootstrap = LOCAL_ACTOR_BOOTSTRAP;
  const lowered = name.toLowerCase();
  const existing = service
    .listParticipants(bootstrap)
    .find((participant) => participant.name.toLowerCase() === lowered);
  if (existing !== undefined) {
    return { participantId: existing.id, name: existing.name, kind: existing.kind };
  }
  const created = service.createParticipant(bootstrap, { name, kind: "agent" });
  return { participantId: created.id, name: created.name, kind: created.kind };
}
