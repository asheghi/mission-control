import { api } from "./api";
import type { ApiEnvelope } from "./types";

export const deleteItem = (id: number): Promise<ApiEnvelope> => api(`/api/items/${id}`, { method: "DELETE" });
