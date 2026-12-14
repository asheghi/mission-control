import { ApiError } from "../api/ApiError";

export function isTerminalAuthError(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 401 || error.status === 403);
}
