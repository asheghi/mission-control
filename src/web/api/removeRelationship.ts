import { api } from "./api";
import type { ApiEnvelope } from "./types";

export const removeRelationship = (id: number, relationshipId: number): Promise<ApiEnvelope> => api(`/api/items/${id}/relationships/${relationshipId}`, { method: "DELETE" });
