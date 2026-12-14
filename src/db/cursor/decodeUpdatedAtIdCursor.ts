import { decode } from "./decode";
import { stringPart } from "./stringPart";
import { numberPart } from "./numberPart";

export function decodeUpdatedAtIdCursor(cursor: string): { readonly updatedAt: string; readonly id: number } {
  const parts = decode(cursor, 2);
  return { updatedAt: stringPart(parts[0]), id: numberPart(parts[1]) };
}
