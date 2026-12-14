import { jsonError } from "./jsonError";

export function methodNotAllowed(allow: readonly string[], requestId: string): Response {
  const response = jsonError("METHOD_NOT_ALLOWED", "The HTTP method is not allowed for this path.", requestId);
  response.headers.set("Allow", allow.join(", "));
  return response;
}
