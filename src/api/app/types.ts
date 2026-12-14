import type { Clock } from "../../domain/types";
import type { AuthenticatedActor } from "../../auth/service";
import type { WorkboardService } from "../../app/workboard";
import type { WorkboardEventBroker } from "../../app/events";
import type { ComposeService } from "../../compose/ComposeService";
import type { DurationClock, Logger } from "../../observability/logger";

export interface StaticAsset {
  readonly body: string;
  readonly contentType: string;
}

export interface ApiHandlerDependencies {
  readonly service: WorkboardService;
  readonly broker: WorkboardEventBroker;
  // Transport dependency: resolves a presented credential to an actor.
  readonly authenticate: (credential: string | null | undefined, now: string) => AuthenticatedActor;
  readonly clock?: Clock;
  readonly maxBodyBytes?: number;
  readonly heartbeatMs?: number;
  /**
   * Exempts a streaming response from the runtime's idle timeout. Wired by the
   * server process; absent in tests and embedding hosts that have no timeout.
   */
  readonly disableIdleTimeout?: (request: Request) => void;
  /** Embedded web shell, keyed by path (e.g. "/", "/assets/app.js"). */
  readonly staticAssets?: Record<string, StaticAsset>;
  /**
   * Request sink. Defaults to one bounded JSON line per HTTP request on stderr,
   * so observability is on unless a caller injects its own sink (tests, an
   * embedding process). Only the record is handed over — never a token, header,
   * body, comment, item title, or URL with a query string.
   */
  readonly logger?: Logger;
  /**
   * Drafts work items with a local AI agent CLI. Absent: the compose endpoints
   * report the feature as turned off.
   */
  readonly compose?: ComposeService;
  /** Duration source for records; defaults to a monotonic clock. */
  readonly durationClock?: DurationClock;
}
