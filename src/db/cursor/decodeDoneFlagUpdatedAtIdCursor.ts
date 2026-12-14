import { ValidationError } from "../../domain/errors/ValidationError";
import type { CursorPart } from "../cursor";
import { decode } from "./decode";
import { stringPart } from "./stringPart";
import { numberPart } from "./numberPart";

function doneFlagPart(part: CursorPart | undefined): 0 | 1 {
  if (part !== 0 && part !== 1) throw new ValidationError("Invalid pagination cursor.");
  return part;
}

export function decodeDoneFlagUpdatedAtIdCursor(cursor: string): {
  readonly doneFlag: 0 | 1;
  readonly updatedAt: string;
  readonly id: number;
} {
  const parts = decode(cursor, 3);
  return { doneFlag: doneFlagPart(parts[0]), updatedAt: stringPart(parts[1]), id: numberPart(parts[2]) };
}
