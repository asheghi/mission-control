import { api } from "./api";
import type { ApiEnvelope } from "./types";

export const addComment = (id: number, body: string): Promise<ApiEnvelope> => api(`/api/items/${id}/comments`, { method: "POST", body: { body } });
