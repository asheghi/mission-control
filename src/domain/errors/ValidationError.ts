import { WorkboardError } from "./WorkboardError";

export class ValidationError extends WorkboardError {
  constructor(message: string, details?: Readonly<Record<string, unknown>>) {
    super("VALIDATION", message, details);
  }
}
