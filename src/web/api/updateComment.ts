import { api } from "./api";
import type { ApiEnvelope } from "./types";

export const updateComment = (id: number, body: string): Promise<ApiEnvelope> => api(`/api/comments/${id}`, { method: "PATCH", body: { body } });
