import type { Clock } from "../../domain/types";
import type { WorkboardService } from "../../app/workboard";
import type { RequestLogObserver } from "../../observability/request-log";
import type { Authenticator } from "../router";

export interface McpHttpDependencies {
  readonly service: WorkboardService;
  readonly authenticate: Authenticator;
  readonly clock?: Clock;
  readonly maxBodyBytes?: number;
  /**
   * Optional per-request observer. When present the endpoint emits the single
   * mcp-http record for each request; the MCP JSON-RPC body is forwarded to the
   * SDK verbatim and never observed.
   */
  readonly observer?: RequestLogObserver;
}
