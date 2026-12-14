import { api } from "./api";
import type { ApiEnvelope } from "./types";

export const deleteLabel = (id: number): Promise<ApiEnvelope> => api(`/api/labels/${id}`, { method: "DELETE" });
