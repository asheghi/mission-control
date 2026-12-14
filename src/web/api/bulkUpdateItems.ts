import { api } from "./api";
import type { ApiEnvelope } from "./types";

export const bulkUpdateItems = (ids: readonly number[], patch: Record<string, unknown>): Promise<ApiEnvelope> => api("/api/items/bulk", { method: "POST", body: { ids, patch } });
