import type { ParsedRange } from "./types";

/**
 * Turn a parsed range into concrete offsets, or null when it cannot be
 * satisfied by an object of this size (which is answered with 416).
 */
export function resolveRange(
  range: ParsedRange,
  size: number,
): { readonly start: number; readonly endInclusive: number } | null {
  if (size <= 0) return null;
  switch (range.kind) {
    case "suffix": {
      // The last N bytes; asking for more than exists means the whole object.
      const start = Math.max(0, size - range.length);
      return { start, endInclusive: size - 1 };
    }
    case "open":
      if (range.start >= size) return null;
      return { start: range.start, endInclusive: size - 1 };
    case "bounded":
      if (range.start >= size) return null;
      // An end past the object is clamped, as the protocol requires.
      return { start: range.start, endInclusive: Math.min(range.endInclusive, size - 1) };
  }
}
