import { api } from "./api";
import type { ApiEnvelope } from "./types";

export const createItem = (input: Record<string, unknown>): Promise<ApiEnvelope> => api("/api/items", { method: "POST", body: input });
