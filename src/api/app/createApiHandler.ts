// Assembles the fetch handler: REST routes, auth, error mapping, SSE, the
// stateless /mcp endpoint, and optional embedded static assets for the web UI.
import { systemClock } from "../../domain/types/systemClock";
import type { Clock } from "../../domain/types";
import { HttpRouter } from "../router";
import { registerItemRoutes } from "../items/registerItemRoutes";
import { registerParticipantRoutes } from "../participants";
import { registerLabelRoutes } from "../labels";
import { registerAttachmentRoutes } from "../attachments/registerAttachmentRoutes";
import { registerEventsRoute } from "../events/registerEventsRoute";
import { registerComposeRoutes } from "../compose/registerComposeRoutes";
import { handleMcpRequest } from "../mcp-http/handleMcpRequest";
import { MCP_ENDPOINT_PATH } from "../mcp-http/MCP_ENDPOINT_PATH";
import { createLogger } from "../../observability/logger/createLogger";
import { createRequestLogObserver } from "../../observability/request-log/createRequestLogObserver";
import { DEFAULT_MAX_BODY_BYTES } from "./DEFAULT_MAX_BODY_BYTES";
import type { ApiHandlerDependencies } from "./types";

export function createApiHandler(deps: ApiHandlerDependencies): (request: Request) => Promise<Response> {
  const clock: Clock = deps.clock ?? systemClock;
  // The observer is the one place a transport record is emitted; both the REST
  // router and the /mcp endpoint share it so every request is logged once.
  const observer = createRequestLogObserver({
    logger: deps.logger ?? createLogger(),
    ...(deps.durationClock !== undefined ? { clock: deps.durationClock } : {}),
  });
  const router = new HttpRouter(deps.authenticate, () => clock.now(), observer);
  const maxBodyBytes = deps.maxBodyBytes ?? DEFAULT_MAX_BODY_BYTES;

  router.add("GET", "/api/health", (ctx) => {
    return new Response(JSON.stringify({ data: { status: "ok" } }), {
      status: 200,
      headers: { "Content-Type": "application/json; charset=utf-8", "X-Request-Id": ctx.requestId },
    });
  }, { auth: false });

  registerItemRoutes(router, { service: deps.service, maxBodyBytes });
  registerParticipantRoutes(router, { service: deps.service, maxBodyBytes });
  registerLabelRoutes(router, { service: deps.service, maxBodyBytes });
  registerAttachmentRoutes(router, { service: deps.service });
  registerComposeRoutes(router, {
    service: deps.service,
    compose: deps.compose,
    maxBodyBytes,
    ...(deps.disableIdleTimeout !== undefined ? { disableIdleTimeout: deps.disableIdleTimeout } : {}),
  });
  registerEventsRoute(router, {
    broker: deps.broker,
    ...(deps.heartbeatMs !== undefined ? { heartbeatMs: deps.heartbeatMs } : {}),
    ...(deps.disableIdleTimeout !== undefined ? { disableIdleTimeout: deps.disableIdleTimeout } : {}),
  });

  return async (request: Request) => {
    const { pathname } = new URL(request.url);
    if (pathname === MCP_ENDPOINT_PATH) {
      return handleMcpRequest(
        {
          service: deps.service,
          authenticate: deps.authenticate,
          clock,
          observer,
          ...(deps.maxBodyBytes !== undefined ? { maxBodyBytes: deps.maxBodyBytes } : {}),
        },
        request,
      );
    }
    if (pathname.startsWith("/api/") || pathname === "/healthz") return router.handle(request);

    const assets = deps.staticAssets;
    if (assets !== undefined) {
      const asset = pathname === "/" ? assets["/"] : assets[pathname];
      if (asset !== undefined) {
        return new Response(asset.body, {
          status: 200,
          headers: { "Content-Type": asset.contentType, "Cache-Control": "no-cache" },
        });
      }
    }
    return router.handle(request);
  };
}
