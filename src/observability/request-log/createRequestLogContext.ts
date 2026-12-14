import type { DurationClock } from "../logger";
import type { RequestLogContext } from "../request-log";
import { stateOf } from "./stateOf";
import { states } from "./states";
import { requestIdOf } from "./requestIdOf";

export function createRequestLogContext(request: Request, clock: DurationClock): RequestLogContext {
  const context: RequestLogContext = {
    requestId: () => stateOf(context).requestId,
    participantId: () => stateOf(context).participantId,
  };
  states.set(context, {
    requestId: requestIdOf(request),
    startedAtMs: clock.nowMs(),
    emitted: false,
  });
  return context;
}
