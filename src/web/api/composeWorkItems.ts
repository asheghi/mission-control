import { api } from "./api";
import type { ApiEnvelope } from "./types";

/** Asks the chosen agent for a draft. Nothing is written on the board. */
export const composeWorkItems = (input: Record<string, unknown>, signal?: AbortSignal): Promise<ApiEnvelope> =>
  api("/api/compose", { method: "POST", body: input, ...(signal !== undefined ? { signal } : {}) });
