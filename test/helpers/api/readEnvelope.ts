import type { ApiEnvelope } from "./ApiEnvelope";

/** Parses a response body as the REST envelope; the single place the cast lives. */
export async function readEnvelope(response: Response): Promise<ApiEnvelope> {
  return (await response.json()) as ApiEnvelope;
}
