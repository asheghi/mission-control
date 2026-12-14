export function jsonHeaders(requestId: string): Headers {
  const headers = new Headers({ "Content-Type": "application/json; charset=utf-8" });
  headers.set("X-Request-Id", requestId);
  return headers;
}
