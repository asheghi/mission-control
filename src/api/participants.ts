import type { WorkboardService } from "../app/workboard";
import { parseIdParam } from "./items/parseIdParam";
import { jsonSuccess } from "./response/jsonSuccess";
import { readJsonBody } from "./response/readJsonBody";
import type { HttpRouter } from "./router";

export interface ParticipantRouteDeps {
  readonly service: WorkboardService;
  readonly maxBodyBytes: number;
}

export function registerParticipantRoutes(router: HttpRouter, deps: ParticipantRouteDeps): void {
  router.add("GET", "/api/participants", (ctx) => {
    return jsonSuccess(deps.service.listParticipants(ctx.actor), undefined, ctx.requestId);
  });

  // The participant the presented credential belongs to: the browser uses it
  // to label "you" and to decide which comments it may offer to edit.
  router.add("GET", "/api/me", (ctx) => {
    return jsonSuccess(deps.service.getParticipant(ctx.actor, ctx.actor.participantId), undefined, ctx.requestId);
  });

  router.add("POST", "/api/participants", async (ctx) => {
    const input = await readJsonBody(ctx.request, deps.maxBodyBytes);
    const participant = deps.service.createParticipant(ctx.actor, input);
    return jsonSuccess(participant, undefined, ctx.requestId, 201);
  });

  router.add("PATCH", "/api/participants/:id", async (ctx) => {
    const input = await readJsonBody(ctx.request, deps.maxBodyBytes);
    const participant = deps.service.renameParticipant(ctx.actor, parseIdParam(ctx.params.id), input);
    return jsonSuccess(participant, undefined, ctx.requestId);
  });
}
