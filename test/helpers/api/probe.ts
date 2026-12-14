import type { ApiEnvelope } from "./ApiEnvelope";
import { readEnvelope } from "./readEnvelope";

export interface Probed {
  readonly status: number;
  readonly body: ApiEnvelope;
  readonly requestId: string | null;
  readonly headers: { get(name: string): string | null };
}

export async function probe(responsePromise: Promise<Response> | Response): Promise<Probed> {
  const response = await responsePromise;
  return { status: response.status, body: await readEnvelope(response), requestId: response.headers.get("x-request-id"), headers: response.headers };
}
