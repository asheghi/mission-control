import type { WorkboardErrorCode } from "../domain/errors";

export type RequestTransport = "rest" | "mcp-http";

export type RequestOutcome = "ok" | WorkboardErrorCode | `HTTP_${number}`;

/** The complete allowlist for a request log record. */
export interface RequestLogRecord {
  readonly requestId: string;
  readonly transport: RequestTransport;
  readonly method: string;
  /** A query-free route pathname or canonical route pattern. */
  readonly pathname: string;
  /** Present only after successful authentication. */
  readonly participantId?: number;
  readonly durationMs: number;
  readonly status: number;
  readonly outcome: RequestOutcome;
}

/** Receives one complete JSON line, without a trailing newline. */
export type LogSink = (line: string) => void;

export interface Logger {
  logRequest(record: RequestLogRecord): void;
}

export interface DurationClock {
  nowMs(): number;
}

export interface LoggerOptions {
  readonly sink?: LogSink;
}
