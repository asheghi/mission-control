import { WorkboardError } from "../../domain/errors/WorkboardError";
import { jsonError } from "./jsonError";

/**
 * Error mapping with the unexpected-failure report injected, so a caller that
 * owns an observability sink can report through it instead of process-wide
 * stderr. A WorkboardError is an expected, documented outcome: it is never
 * reported anywhere.
 */
export function mapErrorWithReport(
  error: unknown,
  requestId: string,
  report: (error: unknown, requestId: string) => void,
): Response {
  if (error instanceof WorkboardError) {
    return jsonError(error.code, error.message, requestId, error.details);
  }
  report(error, requestId);
  return jsonError("INTERNAL", "An internal error occurred.", requestId);
}
