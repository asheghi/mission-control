import { ApiError } from "../api/ApiError";

const CODE_MESSAGES: Readonly<Record<string, string>> = Object.freeze({
  VALIDATION_ERROR: "Check the entered values and try again.",
  INVALID_INPUT: "Check the entered values and try again.",
  NOT_FOUND: "The requested resource could not be found.",
  CONFLICT: "This change conflicts with current data. Refresh and try again.",
  RATE_LIMITED: "Too many requests. Wait a moment and try again.",
});

const STATUS_MESSAGES: Readonly<Record<number, string>> = Object.freeze({
  400: "Check the entered values and try again.",
  401: "Your session is no longer valid. Sign in again.",
  403: "Your session is no longer valid. Sign in again.",
  404: "The requested resource could not be found.",
  409: "This change conflicts with current data. Refresh and try again.",
  422: "Check the entered values and try again.",
  429: "Too many requests. Wait a moment and try again.",
  500: "The service could not complete the request. Try again.",
  502: "The service is temporarily unavailable. Try again.",
  503: "The service is temporarily unavailable. Try again.",
  504: "The service is temporarily unavailable. Try again.",
});

export function publicErrorMessage(error: unknown, fallback = "Something went wrong. Try again."): string {
  if (!(error instanceof ApiError)) return fallback;
  return CODE_MESSAGES[error.code] ?? STATUS_MESSAGES[error.status] ?? fallback;
}
