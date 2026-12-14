import { api } from "./api";
import type { ApiEnvelope } from "./types";

export const reorderItem = (id: number, input: Record<string, unknown>): Promise<ApiEnvelope> => api(`/api/items/${id}/reorder`, { method: "POST", body: input });
