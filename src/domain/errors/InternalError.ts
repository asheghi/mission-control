import { WorkboardError } from "./WorkboardError";

export class InternalError extends WorkboardError {
  constructor(message = "An internal error occurred.", options?: ErrorOptions) {
    super("INTERNAL", message, undefined, options);
  }
}
