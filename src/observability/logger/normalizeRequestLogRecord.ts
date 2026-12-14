import type { RequestLogRecord } from "../logger";
import { boundedInteger } from "./boundedInteger";
import { boundedText } from "./boundedText";
import { MAX_REQUEST_ID_LENGTH } from "./MAX_REQUEST_ID_LENGTH";
import { MAX_METHOD_LENGTH } from "./MAX_METHOD_LENGTH";
import { MAX_PATHNAME_LENGTH } from "./MAX_PATHNAME_LENGTH";
import { MAX_DURATION_MS } from "./MAX_DURATION_MS";
import { httpStatusOutcome } from "./httpStatusOutcome";

/**
 * Rebuilds the record from an explicit allowlist. Unknown properties on an
 * untyped caller are never serialized.
 */
export function normalizeRequestLogRecord(record: RequestLogRecord): RequestLogRecord {
  const participantId = Number.isSafeInteger(record.participantId) && (record.participantId ?? 0) > 0
    ? record.participantId
    : undefined;
  const status = boundedInteger(record.status, 100, 599, 500);

  return {
    requestId: boundedText(record.requestId, MAX_REQUEST_ID_LENGTH, "unavailable"),
    transport: record.transport === "mcp-http" ? "mcp-http" : "rest",
    method: boundedText(record.method.toUpperCase(), MAX_METHOD_LENGTH, "UNKNOWN"),
    pathname: boundedText(record.pathname, MAX_PATHNAME_LENGTH, "unknown"),
    ...(participantId !== undefined ? { participantId } : {}),
    durationMs: boundedInteger(record.durationMs, 0, MAX_DURATION_MS, 0),
    status,
    outcome: httpStatusOutcome(status),
  };
}
