import { ValidationError } from "../../domain/errors/ValidationError";
import type { CursorPart } from "../cursor";

export function stringPart(part: CursorPart | undefined): string {
  if (typeof part !== "string") throw new ValidationError("Invalid pagination cursor.");
  return part;
}
