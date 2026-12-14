import { WorkboardError } from "./WorkboardError";

export class ConflictError extends WorkboardError {
  constructor(message: string) {
    super("CONFLICT", message);
  }
}
