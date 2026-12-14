import { api } from "./api";
import type { ApiEnvelope } from "./types";

export const health = (): Promise<ApiEnvelope> => api("/api/health");
