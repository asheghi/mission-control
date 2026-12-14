import { api } from "./api";
import type { ApiEnvelope } from "./types";

export const addRelationship = (id: number, input: Record<string, unknown>): Promise<ApiEnvelope> => api(`/api/items/${id}/relationships`, { method: "POST", body: input });
