// Stateless Streamable HTTP MCP endpoint at /mcp (plan decision: 2025-era
// stateless pattern — a fresh McpServer + transport per POST, sessions
// disabled, GET/DELETE rejected). The installed SDK generation (1.30.0)
// negotiates the 2025-11-25 protocol revision, matching the DSH bridge.
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { systemClock } from "../../domain/types/systemClock";
import { ForbiddenError } from "../../domain/errors/ForbiddenError";
import { bearerToken } from "../../auth/middleware";
import { discardUnexpectedError } from "../response/discardUnexpectedError";
import { jsonError } from "../response/jsonError";
import { mapErrorWithReport } from "../response/mapErrorWithReport";
import { readBodyText } from "../response/readBodyText";
import { buildMcpServer } from "../../mcp/buildMcpServer";
import { createRequestLogContext } from "../../observability/request-log/createRequestLogContext";
import { createRequestLogObserver } from "../../observability/request-log/createRequestLogObserver";
import { finishRequest } from "../../observability/request-log/finishRequest";
import { setRequestParticipant } from "../../observability/request-log/setRequestParticipant";
import { DEFAULT_MCP_MAX_BODY_BYTES } from "./DEFAULT_MCP_MAX_BODY_BYTES";
import { isAllowedOrigin } from "./isAllowedOrigin";
import { MCP_ENDPOINT_PATH } from "./MCP_ENDPOINT_PATH";
import type { McpHttpDependencies } from "./types";

export async function handleMcpRequest(deps: McpHttpDependencies, request: Request): Promise<Response> {
  // One context and one timer per request, shared with the REST transport's
  // record shape; only the transport label differs.
  const observer = deps.observer ?? createRequestLogObserver();
  const context = createRequestLogContext(request, observer.clock);
  const requestId = context.requestId();
  const withRequestId = (response: Response): Response => {
    response.headers.set("X-Request-Id", requestId);
    finishRequest(observer, context, {
      transport: "mcp-http",
      method: request.method,
      pathname: MCP_ENDPOINT_PATH,
      status: response.status,
    });
    return response;
  };

  try {
    if (request.method !== "POST") {
      // Stateless: no SSE listening (GET) and no session to terminate (DELETE).
      const response = jsonError("METHOD_NOT_ALLOWED", "The MCP endpoint accepts POST only.", requestId);
      response.headers.set("Allow", "POST");
      return withRequestId(response);
    }

    const origin = request.headers.get("origin");
    if (origin !== null && !isAllowedOrigin(origin)) {
      throw new ForbiddenError("This origin is not allowed to use the MCP endpoint.");
    }

    // Authenticate before consuming the body: an unauthenticated caller gets
    // 401 without the server ever buffering its payload.
    const actor = deps.authenticate(bearerToken(request), (deps.clock ?? systemClock).now());
    setRequestParticipant(context, actor.participantId);

    // Stream the body under a hard byte cap (readBodyText aborts past the
    // limit), and count bytes — not UTF-16 code units — against maxBytes.
    const maxBytes = deps.maxBodyBytes ?? DEFAULT_MCP_MAX_BODY_BYTES;
    const raw = await readBodyText(request, maxBytes);
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return withRequestId(jsonError("VALIDATION", "Malformed JSON body.", requestId));
    }

    // Stateless 2025-era pattern (proven by the Task 1 spike): a fresh server
    // and transport per POST; the absent sessionIdGenerator disables session
    // management, so no MCP-Session-Id is ever issued.
    const mcpServer = buildMcpServer(deps.service, actor);
    const transport = new WebStandardStreamableHTTPServerTransport({
      enableJsonResponse: true,
    });
    request.signal.addEventListener("abort", () => {
      void transport.close();
      void mcpServer.close();
    });
    await mcpServer.connect(transport);
    const response = await transport.handleRequest(request, { parsedBody: parsed });
    void transport.close();
    void mcpServer.close();
    return withRequestId(response);
  } catch (error) {
    // An unexpected failure is reported through the observer's sink (one
    // bounded record) rather than process-wide stderr with a stack.
    return withRequestId(
      mapErrorWithReport(error, requestId, discardUnexpectedError),
    );
  }
}
