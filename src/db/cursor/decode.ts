import { ValidationError } from "../../domain/errors/ValidationError";
import type { CursorPart } from "../cursor";

export function decode(cursor: string, expectedLength: number): CursorPart[] {
  let parsed: unknown;
  try {
    const json = Buffer.from(cursor, "base64url").toString("utf8");
    parsed = JSON.parse(json);
  } catch {
    throw new ValidationError("Invalid pagination cursor.");
  }
  if (!Array.isArray(parsed) || parsed.length !== expectedLength) {
    throw new ValidationError("Invalid pagination cursor.");
  }
  for (const part of parsed) {
    if (typeof part !== "string" && typeof part !== "number" && typeof part !== "boolean") {
      throw new ValidationError("Invalid pagination cursor.");
    }
  }
  return parsed as CursorPart[];
}
