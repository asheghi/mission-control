import { PayloadTooLargeError } from "../../domain/errors/PayloadTooLargeError";

/**
 * Reads the request body as UTF-8 text with a hard byte cap enforced while
 * streaming. Unlike a bare `request.text()`, an oversized or lying
 * content-length body never gets fully buffered: the read aborts as soon as
 * the running total exceeds maxBytes (413 to the caller via WorkboardError).
 */
export async function readBodyText(request: Request, maxBytes: number): Promise<string> {
  const contentLength = request.headers.get("content-length");
  if (contentLength !== null && Number(contentLength) > maxBytes) {
    throw new PayloadTooLargeError();
  }
  if (request.body === null) return "";
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let total = 0;
  const chunks: string[] = [];
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel("payload too large").catch(() => {});
        throw new PayloadTooLargeError();
      }
      chunks.push(decoder.decode(value, { stream: true }));
    }
    chunks.push(decoder.decode());
  } finally {
    reader.releaseLock();
  }
  return chunks.join("");
}
