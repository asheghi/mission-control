import type { DurationClock, Logger, RequestTransport } from "./logger";

export interface RequestLogObserver {
  readonly logger: Logger;
  readonly clock: DurationClock;
}

export interface RequestLogObserverOptions {
  readonly logger?: Logger;
  readonly clock?: DurationClock;
}

export interface RequestLogContext {
  requestId(): string;
  participantId(): number | undefined;
}

export interface RequestState {
  readonly requestId: string;
  readonly startedAtMs: number;
  participantId?: number;
  emitted: boolean;
}

export interface FinishRequestInput {
  readonly transport: RequestTransport;
  readonly method: string;
  readonly pathname: string;
  readonly status: number;
}
