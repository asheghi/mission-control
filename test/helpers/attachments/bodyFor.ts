import { streamBody } from "../../../src/api/response/streamBody";

/** A streamed body built directly, for calls that never reach the bytes. */
export function bodyFor(bytes: Uint8Array) {
  const request = new Request("http://localhost/upload", { method: "POST", body: new Blob([bytes]).stream() });
  return streamBody(request, 1024 * 1024, 64);
}
