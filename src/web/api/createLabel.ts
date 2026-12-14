import { api } from "./api";
import type { ApiEnvelope } from "./types";

export const createLabel = (input: Record<string, unknown>): Promise<ApiEnvelope> => api("/api/labels", { method: "POST", body: input });
