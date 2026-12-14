import { WorkboardError } from "./WorkboardError";

export class AuthenticationError extends WorkboardError {
  constructor() {
    super("UNAUTHENTICATED", "Authentication failed.");
  }
}
