import { httpStatusOutcome } from "../logger/httpStatusOutcome";
import type { DurationClock, RequestLogRecord } from "../logger";
import type { RequestLogObserver, RequestLogContext, FinishRequestInput } from "../request-log";
import { stateOf } from "./stateOf";

function elapsedMs(startedAtMs: number, clock: DurationClock): number {
  const elapsed = clock.nowMs() - startedAtMs;
  return Number.isFinite(elapsed) && elapsed > 0 ? elapsed : 0;
}

/**
 * Emits at most once for this context, even if a future transport branch
 * accidentally attempts to finish the same request twice.
 */
export function finishRequest(
  observer: RequestLogObserver,
  context: RequestLogContext,
  input: FinishRequestInput,
): void {
  const state = stateOf(context);
  if (state.emitted) return;
  state.emitted = true;

  const record: RequestLogRecord = {
    requestId: state.requestId,
    transport: input.transport,
    method: input.method,
    pathname: input.pathname,
    ...(state.participantId !== undefined ? { participantId: state.participantId } : {}),
    durationMs: elapsedMs(state.startedAtMs, observer.clock),
    status: input.status,
    outcome: httpStatusOutcome(input.status),
  };
  observer.logger.logRequest(record);
}
