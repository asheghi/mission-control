import { ApiError } from "./ApiError";
import { getToken } from "./getToken";
import { readErrorBody } from "./readErrorBody";
import type { ApiEnvelope, ApiRequestOptions } from "./types";

// Workboard API client (browser). Thin typed wrapper over the REST surface:
// bearer token from localStorage (survives server restarts, tabs, and browser
// restarts; sessionStorage is only read to migrate tokens from older builds),
// stable error envelope parsing.
export async function api(path: string, options: ApiRequestOptions = {}): Promise<ApiEnvelope> {
  const { headers: extraHeaders, body: rawBody, ...rest } = options;
  const headers: Record<string, string> = { ...extraHeaders };
  const token = getToken();
  if (token) headers["Authorization"] = `Bearer ${token}`;
  let body: BodyInit | undefined;
  if (rawBody instanceof FormData) body = rawBody;
  else if (rawBody !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(rawBody);
  }
  const response = await fetch(path, { ...rest, headers, ...(body !== undefined ? { body } : {}) });

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    // 204s and stream errors have no JSON body.
  }

  if (!response.ok) {
    const error = readErrorBody(payload);
    throw new ApiError(
      typeof error.code === "string" ? error.code : "HTTP_ERROR",
      typeof error.message === "string" ? error.message : response.statusText,
      response.status,
      error.details,
    );
  }
  return (payload ?? { data: null }) as ApiEnvelope;
}
