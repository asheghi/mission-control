import { api } from "./api";
import type { ApiEnvelope } from "./types";

export const getItem = (id: number): Promise<ApiEnvelope> => api(`/api/items/${id}`);
