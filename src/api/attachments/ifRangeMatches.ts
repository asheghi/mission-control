/**
 * Whether an `If-Range` validator still describes the current bytes.
 *
 * The attachment's sha256 is the validator: it changes exactly when the contents
 * do, and it is served as a strong ETag. A date-form validator is not accepted,
 * because without a recorded modification time it cannot be compared honestly;
 * declining to match is the safe answer, since it yields the whole file rather
 * than a splice.
 */
export function ifRangeMatches(ifRange: string, sha256: string): boolean {
  const value = ifRange.trim();
  if (value === "" || sha256 === "") return false;
  return value === `"${sha256}"` || value.toLowerCase() === sha256.toLowerCase();
}
