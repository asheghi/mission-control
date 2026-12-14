import { decode } from "./decode";
import { stringPart } from "./stringPart";
import { numberPart } from "./numberPart";

export function decodeCreatedAtIdCursor(cursor: string): { readonly createdAt: string; readonly id: number } {
  const parts = decode(cursor, 2);
  return { createdAt: stringPart(parts[0]), id: numberPart(parts[1]) };
}
