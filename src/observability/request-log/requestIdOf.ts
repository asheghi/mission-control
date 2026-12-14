import { SAFE_REQUEST_ID } from "./SAFE_REQUEST_ID";

export function requestIdOf(request: Request): string {
  const supplied = request.headers.get("x-request-id")?.trim();
  // Request ids cross the log boundary. Accept only a canonical UUID; arbitrary
  // header text could itself be a credential or user content. Unsafe values are
  // replaced rather than sanitized after they have entered the record.
  return supplied !== undefined && SAFE_REQUEST_ID.test(supplied) ? supplied : crypto.randomUUID();
}
