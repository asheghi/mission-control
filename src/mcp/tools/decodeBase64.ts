import { ValidationError } from "../../domain/errors/ValidationError";

/**
 * Decode base64 with a hard size bound.
 *
 * The bound is applied to the decoded payload, and the encoded length is
 * checked first so a huge argument is rejected without allocating for it.
 */
export function decodeBase64(input: string, maxBytes: number): Uint8Array {
  // 4 encoded characters carry at most 3 bytes; padding only shrinks the result.
  if (input.length > Math.ceil((maxBytes * 4) / 3) + 4) {
    throw new ValidationError(`Attachment content is larger than the ${maxBytes / (1024 * 1024)} MiB tool limit.`);
  }
  // `Buffer.from` is lenient: it skips characters it does not recognise and
  // silently yields different bytes. Verified — `!!!not base64!!!` decodes to
  // six bytes rather than failing. A caller whose base64 was malformed would
  // then be told their *file type* was wrong, which sends them looking in the
  // wrong place, so the encoding is checked before decoding.
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(input.trim()) || input.trim().length % 4 !== 0) {
    throw new ValidationError("Attachment content is not valid base64.");
  }
  const decoded = Buffer.from(input.trim(), "base64");
  if (decoded.byteLength === 0) throw new ValidationError("Attachment content is not valid base64.");
  if (decoded.byteLength > maxBytes) {
    throw new ValidationError(`Attachment content is larger than the ${maxBytes / (1024 * 1024)} MiB tool limit.`);
  }
  return new Uint8Array(decoded);
}
