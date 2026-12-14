import { SNIFF_PREFIX_BYTES } from "../../domain/attachments/SNIFF_PREFIX_BYTES";

/** How many leading bytes are captured for signature sniffing. */
export function sniffPrefixBytes(_declaredMediaType: string): number {
  // The prefix is a fixed small window; the declared type is accepted here only
  // so a caller cannot be tempted to pass a size derived from client input.
  return SNIFF_PREFIX_BYTES;
}
