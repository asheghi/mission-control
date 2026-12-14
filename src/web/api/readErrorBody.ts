import { isRecord } from "./isRecord";
import type { ApiErrorBody } from "./types";

/** The `error` member of a parsed response body, or `{}` when absent. */
export function readErrorBody(payload: unknown): ApiErrorBody {
  if (!isRecord(payload)) return {};
  const error = payload["error"];
  return isRecord(error) ? error : {};
}
