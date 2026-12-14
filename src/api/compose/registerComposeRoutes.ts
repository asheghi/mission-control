import type { WorkboardService } from "../../app/workboard";
import type { ComposeService } from "../../compose/ComposeService";
import type { ComposeContext } from "../../compose/types";
import type { Actor } from "../../domain/types";
import { ForbiddenError } from "../../domain/errors/ForbiddenError";
import { jsonSuccess } from "../response/jsonSuccess";
import { readJsonBody } from "../response/readJsonBody";
import type { HttpRouter } from "../router";

export interface ComposeRouteDeps {
  readonly service: WorkboardService;
  /** Absent when the server was started with composing turned off. */
  readonly compose: ComposeService | undefined;
  readonly maxBodyBytes: number;
  readonly disableIdleTimeout?: (request: Request) => void;
}

// Composing runs a program on the server's account, so it is for people only:
// agents already have the MCP tools, and a leaked agent token must not be able
// to start processes on the host.
function requireHuman(actor: Actor): void {
  if (actor.kind !== "human") throw new ForbiddenError("Only people can compose work items with an AI agent.");
}

function contextFor(service: WorkboardService, actor: Actor, parentId: number | null): ComposeContext {
  const labels = service.listLabels(actor).map((label) => label.name);
  const { instructions, bodyFormat } = service.getComposeTemplate(actor);
  const template = { instructions, bodyFormat };
  if (parentId === null) return { labels, parent: null, template };
  const { item } = service.getItem(actor, parentId);
  return { labels, parent: { id: item.id, title: item.title, type: item.type }, template };
}

export function registerComposeRoutes(router: HttpRouter, deps: ComposeRouteDeps): void {
  router.add("GET", "/api/compose/agents", async (ctx) => {
    requireHuman(ctx.actor);
    if (deps.compose === undefined) return jsonSuccess({ enabled: false, agents: [] }, undefined, ctx.requestId);
    const refresh = ctx.url.searchParams.get("refresh") === "1";
    const agents = await deps.compose.listAgents(refresh);
    return jsonSuccess({ enabled: true, agents }, undefined, ctx.requestId);
  });

  // The board-wide prompt template. Kept even when composing is turned off,
  // so a board can be prepared before agents are enabled.
  router.add("GET", "/api/compose/template", (ctx) => {
    requireHuman(ctx.actor);
    return jsonSuccess(deps.service.getComposeTemplate(ctx.actor), undefined, ctx.requestId);
  });

  router.add("PUT", "/api/compose/template", async (ctx) => {
    requireHuman(ctx.actor);
    const input = await readJsonBody(ctx.request, deps.maxBodyBytes);
    return jsonSuccess(deps.service.updateComposeTemplate(ctx.actor, input), undefined, ctx.requestId);
  });

  // Returns a draft only; nothing is written. The run can take minutes, so the
  // connection is exempt from the idle timeout, and a client that goes away
  // cancels the agent through the request's abort signal.
  router.add("POST", "/api/compose", async (ctx) => {
    requireHuman(ctx.actor);
    const compose = deps.compose;
    if (compose === undefined) throw new ForbiddenError("Composing with AI agents is turned off on this server.");
    const input = await readJsonBody(ctx.request, deps.maxBodyBytes);
    const context = contextFor(deps.service, ctx.actor, compose.parentIdOf(input));
    deps.disableIdleTimeout?.(ctx.request);
    const draft = await compose.compose(input, context, ctx.request.signal);
    return jsonSuccess(draft, undefined, ctx.requestId);
  });
}
