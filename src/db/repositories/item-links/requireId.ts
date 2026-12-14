import { ValidationError } from "../../../domain/errors/ValidationError";

export function requireId(value: number, name: string): number {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new ValidationError(`${name} must be a positive item id.`);
  }
  return value;
}
