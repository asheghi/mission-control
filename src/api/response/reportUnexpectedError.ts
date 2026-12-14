import { boundedDiagnostic } from "../../observability/diagnostic";

/** Drop control characters (C0 and DEL) and cap the length. */
function boundedRequestId(requestId: string): string {
  return Array.from(requestId)
    .filter((char) => {
      const code = char.codePointAt(0) ?? 0;
      return code > 0x1f && code !== 0x7f;
    })
    .join("")
    .slice(0, 128);
}

/**
 * Report an unhandled failure. The request id is always recorded so a client's
 * correlation id can be matched to the log line; the exception itself is
 * reduced to a bounded class-name-and-message diagnostic, never a stack and
 * never the raw object, because either can carry request-derived material.
 */
export function reportUnexpectedError(error: unknown, requestId: string): void {
  console.error(`[api] unhandled error (request ${boundedRequestId(requestId)}): ${boundedDiagnostic(error)}`);
}
