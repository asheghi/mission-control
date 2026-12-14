import { ISO_BRANDS } from "./ISO_BRANDS";
import { asciiAt } from "./asciiAt";

export function hasIsoBrand(prefix: Uint8Array): boolean {
  return ISO_BRANDS.some((brand) => asciiAt(prefix, 8, brand));
}
