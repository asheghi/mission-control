/**
 * Render a download name safely.
 *
 * Only the stored, sanitized filename is used, and only in the quoted and the
 * RFC 5987 forms. A newline or a quote that reached this header would let an
 * upload inject response headers.
 */
export function contentDisposition(filename: string): string {
  const ascii = filename.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  let encoded: string;
  try {
    encoded = encodeURIComponent(filename);
  } catch {
    // A name that cannot be percent-encoded (a lone surrogate that slipped past
    // sanitizing) must not fail the whole response: fall back to the ASCII form.
    encoded = encodeURIComponent(ascii);
  }
  return `inline; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}
