import { ValidationError } from "../../domain/errors/ValidationError";
import type { CursorPart } from "../cursor";

export function numberPart(part: CursorPart | undefined): number {
  if (typeof part !== "number") throw new ValidationError("Invalid pagination cursor.");
  return part;
}
