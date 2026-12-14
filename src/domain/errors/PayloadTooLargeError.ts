import { WorkboardError } from "./WorkboardError";

export class PayloadTooLargeError extends WorkboardError {
  constructor(message = "The request body is too large.") {
    super("PAYLOAD_TOO_LARGE", message);
  }
}
