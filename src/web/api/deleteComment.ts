import { api } from "./api";
import type { ApiEnvelope } from "./types";

export const deleteComment = (id: number): Promise<ApiEnvelope> => api(`/api/comments/${id}`, { method: "DELETE" });
