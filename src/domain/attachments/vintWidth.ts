/** Width in bytes of an EBML variable-length integer, or null when malformed. */
export function vintWidth(leadingByte: number): number | null {
  for (let width = 1; width <= 8; width += 1) {
    if ((leadingByte & (0x80 >> (width - 1))) !== 0) return width;
  }
  return null;
}
