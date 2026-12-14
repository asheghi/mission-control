import { WorkboardError } from "./WorkboardError";

export class ForbiddenError extends WorkboardError {
  constructor(message = "Access is forbidden.") {
    super("FORBIDDEN", message);
  }
}
