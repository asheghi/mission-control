// Response conventions (docs/plans/main-product-implementation.md §7 Task 8):
// success: { "data": ..., "meta": ... } — error: { "error": { code, message, details? } }
// Every response carries a correlation ID in x-request-id.
import { jsonHeaders } from "./jsonHeaders";

export function jsonSuccess(
  data: unknown,
  meta: Record<string, unknown> | undefined,
  requestId: string,
  status = 200,
): Response {
  const body = meta === undefined ? { data } : { data, meta };
  return new Response(JSON.stringify(body), {
    status,
    headers: jsonHeaders(requestId),
  });
}
