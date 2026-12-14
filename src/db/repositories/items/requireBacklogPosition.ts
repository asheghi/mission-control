import { ValidationError } from "../../../domain/errors/ValidationError";
import { FIRST_BACKLOG_POSITION } from "./FIRST_BACKLOG_POSITION";

export function requireBacklogPosition(position: number): number {
  if (!Number.isSafeInteger(position) || position < FIRST_BACKLOG_POSITION) {
    throw new ValidationError(
      `Invalid backlog position ${position}; expected a nonnegative integer.`,
    );
  }
  return position;
}
