import type { ParsedRange } from "./types";

/**
 * Parse a single `bytes=` range.
 *
 * Multiple ranges are refused rather than half-supported: answering them
 * correctly needs a multipart response, and no browser asks for one when
 * playing media. A suffix range (`bytes=-500`) and an open-ended range
 * (`bytes=500-`) are resolved against the object size by the caller, which is
 * the only place the size is known.
 */
export function parseRangeHeader(header: string | null): ParsedRange | null {
  if (header === null) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (match === null) {
    // A syntactically valid but unsupported form (multiple ranges, or a unit
    // other than bytes) is ignored: RFC 9110 lets a server send the whole
    // representation when it does not honour the range.
    return null;
  }
  const [, rawStart = "", rawEnd = ""] = match;
  if (rawStart === "" && rawEnd === "") return null;
  if (rawStart === "") {
    const suffix = Number(rawEnd);
    if (!Number.isSafeInteger(suffix) || suffix <= 0) return null;
    return { kind: "suffix", length: suffix };
  }
  const start = Number(rawStart);
  if (!Number.isSafeInteger(start) || start < 0) return null;
  if (rawEnd === "") return { kind: "open", start };
  const end = Number(rawEnd);
  if (!Number.isSafeInteger(end) || end < start) return null;
  return { kind: "bounded", start, endInclusive: end };
}
