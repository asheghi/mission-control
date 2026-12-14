import { api } from "./api";
import type { ApiEnvelope } from "./types";

export const updateLabel = (id: number, patch: Record<string, unknown>): Promise<ApiEnvelope> => api(`/api/labels/${id}`, { method: "PATCH", body: patch });
