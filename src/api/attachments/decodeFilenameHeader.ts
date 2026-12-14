/**
 * Read the upload filename from a header.
 *
 * `X-Filename` carries the percent-encoded name; `Content-Disposition` is
 * accepted as a fallback for clients that model the upload as a form part.
 * Whatever arrives is a display name only — it never becomes a path.
 */
export function decodeFilenameHeader(headers: Headers): string | null {
  const direct = headers.get("x-filename");
  if (direct !== null && direct !== "") return decodePercent(direct);
  const disposition = headers.get("content-disposition");
  if (disposition === null) return null;
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition);
  return match?.[1] === undefined ? null : decodePercent(match[1]);
}

function decodePercent(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    // Malformed percent-encoding must not fail the upload: the name is
    // cosmetic, and the stored bytes are what matter.
    return raw;
  }
}
