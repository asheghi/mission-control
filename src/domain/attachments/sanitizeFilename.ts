import { FILENAME_MAX_LENGTH } from "./FILENAME_MAX_LENGTH";

/**
 * Reduce a client-supplied filename to a safe display name.
 *
 * The result is only ever rendered and stored, never joined to a path, but it
 * still must not carry separators, traversal, control characters, or a length
 * that would let one upload bloat a listing.
 */
export function sanitizeFilename(raw: string | null | undefined, fallback = "attachment"): string {
  if (raw === null || raw === undefined) return fallback;
  // Strip any directory part first, then anything that could still confuse a
  // renderer or a shell downstream.
  const base = raw.split(/[\\/]/).pop() ?? "";
  const cleaned = base
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/^\.+/, "")
    .trim();
  if (cleaned === "") return fallback;
  // An unpaired surrogate is accepted by JSON and MCP but cannot be encoded into
  // a header: `encodeURIComponent` throws on it, which would turn one upload into
  // a permanent 500 on that attachment's content route. Normalizing here keeps
  // the stored name encodable.
  const wellFormed = toWellFormed(cleaned);
  if (wellFormed === "") return fallback;
  return wellFormed.length > FILENAME_MAX_LENGTH ? wellFormed.slice(0, FILENAME_MAX_LENGTH) : wellFormed;
}

/** Replace lone surrogates with U+FFFD, using the runtime helper when present. */
function toWellFormed(value: string): string {
  const native = (value as { toWellFormed?: () => string }).toWellFormed;
  if (typeof native === "function") return native.call(value);
  let out = "";
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = value.charCodeAt(index + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        out += value.charAt(index) + value.charAt(index + 1);
        index += 1;
        continue;
      }
      out += "\uFFFD";
      continue;
    }
    if (code >= 0xdc00 && code <= 0xdfff) {
      out += "\uFFFD";
      continue;
    }
    out += value.charAt(index);
  }
  return out;
}
