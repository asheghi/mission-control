import { WorkboardError } from "./WorkboardError";

export class MethodNotAllowedError extends WorkboardError {
  constructor(message = "The HTTP method is not allowed.") {
    super("METHOD_NOT_ALLOWED", message);
  }
}
