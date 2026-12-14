import { createLogger } from "../logger/createLogger";
import type { RequestLogObserverOptions, RequestLogObserver } from "../request-log";
import { monotonicDurationClock } from "./monotonicDurationClock";

export function createRequestLogObserver(options: RequestLogObserverOptions = {}): RequestLogObserver {
  return {
    logger: options.logger ?? createLogger(),
    clock: options.clock ?? monotonicDurationClock,
  };
}
