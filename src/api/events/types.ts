import type { WorkboardEventBroker } from "../../app/events";

export interface EventRouteDeps {
  readonly broker: WorkboardEventBroker;
  readonly heartbeatMs?: number;
  /**
   * Called once per subscription to exempt the streaming response from the
   * runtime's idle timeout (Bun: `server.timeout(request, 0)`).
   *
   * A live feed is idle by definition, so without this the runtime closes it
   * mid-stream — see DEFAULT_HEARTBEAT_MS.
   */
  readonly disableIdleTimeout?: (request: Request) => void;
}
