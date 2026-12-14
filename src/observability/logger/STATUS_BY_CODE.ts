import type { WorkboardErrorCode } from "../../domain/errors";

export const STATUS_BY_CODE: Readonly<Record<number, WorkboardErrorCode>> = {
  400: "VALIDATION",
  401: "UNAUTHENTICATED",
  403: "FORBIDDEN",
  404: "NOT_FOUND",
  405: "METHOD_NOT_ALLOWED",
  409: "CONFLICT",
  413: "PAYLOAD_TOO_LARGE",
  500: "INTERNAL",
  502: "AGENT_FAILED",
};
