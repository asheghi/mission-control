import { vintWidth } from "./vintWidth";
import { asciiAt } from "./asciiAt";

/**
 * EBML nests the DocType inside the header, so it is searched for rather than
 * read at a fixed offset. Two details matter: the element's size is a
 * variable-length integer whose width is encoded in its leading byte (assuming
 * one byte only works for short values), and matching the declared type keeps a
 * `.mkv` out of the allowlist — it shares the container but declares
 * `matroska`.
 */
export function hasEbmlDocType(prefix: Uint8Array, expected: string): boolean {
  const DOCTYPE_ID = [0x42, 0x82];
  for (let index = 0; index + 4 <= prefix.length; index += 1) {
    if (prefix[index] !== DOCTYPE_ID[0] || prefix[index + 1] !== DOCTYPE_ID[1]) continue;
    const sizeByte = prefix[index + 2] ?? 0;
    const sizeWidth = vintWidth(sizeByte);
    if (sizeWidth === null) continue;
    const declaredAt = index + 2 + sizeWidth;
    if (asciiAt(prefix, declaredAt, expected)) return true;
  }
  return false;
}
