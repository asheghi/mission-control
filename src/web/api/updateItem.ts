import { api } from "./api";
import type { ApiEnvelope } from "./types";

export const updateItem = (id: number, patch: Record<string, unknown>): Promise<ApiEnvelope> => api(`/api/items/${id}`, { method: "PATCH", body: patch });
